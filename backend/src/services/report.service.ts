import { ComplaintStatus } from '@prisma/client';
import { runWithTenant } from '../config/database';
import { formatIstTimestamp } from '../constants';
import { AuthContext } from '../middlewares/auth.middleware';
import { auditRepository } from '../repositories/audit.repository';
import { complaintRepository } from '../repositories/complaint.repository';

function escapeCsvCell(value: string | null | undefined): string {
  const raw = value ?? '';
  // Neutralize CSV formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(1))
    : Number(sorted[mid].toFixed(1));
}

export const reportService = {
  async getSummary(
    auth: AuthContext,
    query: {
      fromDate?: string;
      toDate?: string;
      ward?: string;
      categoryKey?: string;
      status?: ComplaintStatus;
    }
  ) {
    const records = await runWithTenant(auth.tenantId, (tx) =>
      complaintRepository.listForReports(tx, auth.tenantId, {
        fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
        toDate: query.toDate ? new Date(query.toDate) : undefined,
        ward: query.ward,
        categoryKey: query.categoryKey,
        status: query.status,
      })
    );

    const byStatus: Record<string, number> = {
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      PENDING_VERIFICATION: 0,
      RESOLVED: 0,
      REJECTED: 0,
    };
    const wardMap = new Map<string, number>();
    const categoryMap = new Map<string, number>();

    const assignDurationsMin: number[] = [];
    let assignMissingTimestampCount = 0;
    const resolveDurationsMin: number[] = [];
    let resolveMissingTimestampCount = 0;

    for (const c of records) {
      byStatus[c.status] = (byStatus[c.status] ?? 0) + 1;
      wardMap.set(c.wardLabel, (wardMap.get(c.wardLabel) ?? 0) + 1);
      categoryMap.set(c.categoryLabel, (categoryMap.get(c.categoryLabel) ?? 0) + 1);

      if (['ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'RESOLVED'].includes(c.status)) {
        if (c.assignedAt) {
          assignDurationsMin.push((c.assignedAt.getTime() - c.submittedAt.getTime()) / 60000);
        } else {
          assignMissingTimestampCount += 1;
        }
      }

      if (c.status === 'RESOLVED') {
        if (c.resolvedAt) {
          resolveDurationsMin.push((c.resolvedAt.getTime() - c.submittedAt.getTime()) / 60000);
        } else {
          resolveMissingTimestampCount += 1;
        }
      }
    }

    const totalCount = records.length;
    const nonRejectedCount = records.filter((c) => c.status !== 'REJECTED').length;
    const assignedOrBeyondCount = records.filter((c) =>
      ['ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'RESOLVED'].includes(c.status)
    ).length;

    const assignmentCoveragePct =
      nonRejectedCount > 0
        ? Number(((assignedOrBeyondCount / nonRejectedCount) * 100).toFixed(1))
        : 0;

    const resolvedCount = byStatus.RESOLVED;
    const feedbackCount = records.filter((c) => Boolean(c.feedback)).length;

    return {
      totalCount,
      resolvedCount,
      rejectedCount: byStatus.REJECTED,
      assignmentCoveragePct,
      feedbackRatePct:
        resolvedCount > 0 ? Number(((feedbackCount / resolvedCount) * 100).toFixed(1)) : 0,
      medianTimeToAssignMinutes: median(assignDurationsMin),
      medianTimeToResolveMinutes: median(resolveDurationsMin),
      exclusionsDisclosed: {
        assignmentTimingMissingCount: assignMissingTimestampCount,
        resolutionTimingMissingCount: resolveMissingTimestampCount,
      },
      byStatus,
      byWard: Array.from(wardMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([ward, count]) => ({ ward, count })),
      byCategory: Array.from(categoryMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([category, count]) => ({ category, count })),
    };
  },

  async exportCsv(
    auth: AuthContext,
    query: {
      fromDate?: string;
      toDate?: string;
      ward?: string;
      categoryKey?: string;
      status?: ComplaintStatus;
    },
    requestId?: string
  ): Promise<string> {
    const records = await runWithTenant(auth.tenantId, async (tx) => {
      const rows = await complaintRepository.listForReports(tx, auth.tenantId, {
        fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
        toDate: query.toDate ? new Date(query.toDate) : undefined,
        ward: query.ward,
        categoryKey: query.categoryKey,
        status: query.status,
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'REPORT_EXPORTED',
        targetEntity: 'complaints_csv',
        summary: `Exported ${rows.length} complaint record(s) (filters: ward=${query.ward || 'ALL'}, status=${query.status || 'ALL'}).`,
        requestId,
      });

      return rows;
    });

    const headers = [
      'Reference',
      'Submitted (IST)',
      'Category',
      'Waste Type',
      'Ward',
      'Area',
      'Zone',
      'Priority',
      'Status',
      'Assigned Driver',
      'Vehicle',
    ];

    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...records.map((c) =>
        [
          c.reference,
          formatIstTimestamp(c.submittedAt),
          c.categoryLabel,
          c.wasteType,
          c.wardLabel,
          c.areaLabel,
          c.zone,
          c.priority,
          c.status,
          c.assignedDriver?.name || 'Unassigned',
          c.assignedVehicleReg || '-',
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    return lines.join('\r\n');
  },
};
