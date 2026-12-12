import { ComplaintStatus, UserRole } from '@prisma/client';
import { formatIstDateShort, formatIstTimestamp } from '../constants';

interface ComplaintWithRelations {
  id: string;
  tenantId: string;
  reference: string;
  citizenId: string;
  wardId: string | null;
  areaId: string | null;
  wardLabel: string;
  areaLabel: string;
  zone: string;
  categoryId: string | null;
  categoryKey: string;
  categoryLabel: string;
  wasteType: string;
  title: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  priority: string;
  status: ComplaintStatus;
  assignedDriverId: string | null;
  assignedVehicleId: string | null;
  assignedVehicleReg: string | null;
  driverCompletionNote: string | null;
  blockerNote: string | null;
  returnReason: string | null;
  rejectionReason: string | null;
  internalNotes: string | null;
  submittedAt: Date;
  reviewedAt: Date | null;
  assignedAt: Date | null;
  startedAt: Date | null;
  submittedVerifyAt: Date | null;
  resolvedAt: Date | null;
  rejectedAt: Date | null;
  citizen?: { id: string; name: string } | null;
  assignedDriver?: { id: string; name: string; driverCode: string | null } | null;
  evidences?: Array<{
    id: string;
    kind: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    metaText: string | null;
    createdAt: Date;
  }>;
  statusHistory?: Array<{
    id: string;
    previousStatus: ComplaintStatus | null;
    newStatus: ComplaintStatus;
    statusLabel: string;
    tone: string;
    description: string;
    reason: string | null;
    actorName: string;
    actorRole: UserRole;
    createdAt: Date;
  }>;
  feedback?: {
    id: string;
    rating: string;
    comment: string;
    submittedAt: Date;
  } | null;
}

export function serializeComplaint(c: ComplaintWithRelations, viewerRole: UserRole) {
  const beforeEv = c.evidences?.find((e) => e.kind === 'BEFORE');
  const afterEv = c.evidences?.filter(e => e.kind === 'AFTER')
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

  const base = {
    id: c.id,
    reference: c.reference,
    citizenId: c.citizenId,
    citizenName: c.citizen?.name ?? 'Citizen',
    categoryKey: c.categoryKey,
    categoryLabel: c.categoryLabel,
    wasteType: c.wasteType,
    title: c.title,
    description: c.description,
    wardId: c.wardId,
    areaId: c.areaId,
    ward: c.wardLabel,
    area: c.areaLabel,
    zone: c.zone,
    latitude: c.latitude !== null ? String(c.latitude) : undefined,
    longitude: c.longitude !== null ? String(c.longitude) : undefined,
    submittedAt: c.submittedAt.toISOString(),
    submittedAtIst: formatIstTimestamp(c.submittedAt),
    submittedDateShort: formatIstDateShort(c.submittedAt),
    priority: c.priority,
    status: c.status,
    beforeEvidenceId: beforeEv?.id,
    beforePhotoUrl: beforeEv ? `/api/v1/evidence/${beforeEv.id}/file` : undefined,
    beforePhotoName: beforeEv?.originalName,
    beforePhotoMeta: beforeEv?.metaText ?? undefined,
    afterEvidenceId: afterEv?.id,
    afterPhotoUrl: afterEv ? `/api/v1/evidence/${afterEv.id}/file` : undefined,
    afterPhotoName: afterEv?.originalName,
    afterPhotoMeta: afterEv?.metaText ?? undefined,
    assignedDriverId: c.assignedDriverId ?? undefined,
    assignedDriverName: c.assignedDriver?.name ?? undefined,
    assignedVehicleId: c.assignedVehicleId ?? undefined,
    assignedVehicle: c.assignedVehicleReg ?? undefined,
    driverCompletionNote: c.driverCompletionNote ?? undefined,
    blockerNote: c.blockerNote ?? undefined,
    returnReason: c.returnReason ?? undefined,
    rejectionReason: c.rejectionReason ?? undefined,
    timeline: (c.statusHistory ?? []).map((h) => ({
      id: h.id,
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      statusLabel: h.statusLabel,
      tone: h.tone,
      description: h.description,
      reason: h.reason ?? undefined,
      actorName: viewerRole === 'CITIZEN' && h.actorRole !== 'CITIZEN' ? h.actorRole : h.actorName,
      timestamp: h.createdAt.toISOString(),
      timestampIst: formatIstTimestamp(h.createdAt),
    })),
    feedback: c.feedback
      ? {
          id: c.feedback.id,
          rating: c.feedback.rating,
          comment: c.feedback.comment,
          submittedAtIst: formatIstTimestamp(c.feedback.submittedAt),
        }
      : undefined,
  };

  // Internal staff notes are strictly restricted from citizen and driver views (FR-LIFE-07)
  if (viewerRole === 'SUPERVISOR' || viewerRole === 'ADMIN') {
    return {
      ...base,
      internalNotes: c.internalNotes ?? undefined,
    };
  }

  return base;
}
