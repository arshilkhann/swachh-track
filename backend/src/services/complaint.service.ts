import { NMC_DIVISIONS } from '../constants';
import { ComplaintStatus, FeedbackRating, WasteType } from '@prisma/client';
import { runWithTenant } from '../config/database';
import { AuthContext } from '../middlewares/auth.middleware';
import { auditRepository } from '../repositories/audit.repository';
import { complaintRepository } from '../repositories/complaint.repository';
import { evidenceRepository } from '../repositories/evidence.repository';
import { masterDataRepository } from '../repositories/masterData.repository';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnprocessableError,
} from '../utils/errors';
import { buildPaginationMeta, parsePagination } from '../utils/pagination';
import { generateUniqueReference } from '../utils/reference';
import { serializeComplaint } from '../utils/serializers';
import { notificationService } from './notification.service';

export const complaintService = {
  async submitComplaint(
    auth: AuthContext,
    input: {
      categoryKey: string;
      categoryLabel?: string;
      wasteType: WasteType;
      title: string;
      description: string;
      wardId?: string;
      areaId?: string;
      ward: string;
      area: string;
      latitude?: number;
      longitude?: number;
      beforeEvidenceId?: string;
      beforePhotoMeta?: string;
    },
    options: { idempotencyKey?: string; requestId?: string }
  ) {
    const created = await runWithTenant(auth.tenantId, async (tx) => {
      if (options.idempotencyKey) {
        const existing = await complaintRepository.findByIdempotencyKey(
          tx,
          auth.tenantId,
          auth.userId,
          options.idempotencyKey
        );
        if (existing) {
          return { complaint: existing, isReplay: true };
        }
      }

      // Validate waste category when configured in master data
      const masterCategory = await masterDataRepository.findCategoryByKey(
        tx,
        auth.tenantId,
        input.categoryKey
      );
      if (masterCategory && masterCategory.status !== 'ACTIVE') {
        throw new BadRequestError(
          'Selected waste category is inactive',
          'INACTIVE_CATEGORY'
        );
      }

      // Validate ward/area references when provided by ID or matching code
      let resolvedWard = input.wardId
        ? await masterDataRepository.findWardById(tx, auth.tenantId, input.wardId)
        : await masterDataRepository.findWardByCodeOrLabel(tx, auth.tenantId, input.ward);

      if (input.wardId && (!resolvedWard || resolvedWard.status !== 'ACTIVE')) {
        throw new BadRequestError('Unknown or inactive ward reference', 'INVALID_WARD');
      }
      if (resolvedWard && resolvedWard.status !== 'ACTIVE') {
        throw new BadRequestError('Selected ward is inactive', 'INACTIVE_WARD');
      }

      let resolvedAreaId: string | null = null;
      let resolvedAreaLabel = input.area;
      if (input.areaId) {
        const areaRecord = await masterDataRepository.findAreaById(
          tx,
          auth.tenantId,
          input.areaId
        );
        if (!areaRecord || areaRecord.status !== 'ACTIVE') {
          throw new BadRequestError('Unknown or inactive area reference', 'INVALID_AREA');
        }
        if (resolvedWard && areaRecord.wardId !== resolvedWard.id) {
          throw new BadRequestError('Area does not belong to the selected ward', 'INVALID_AREA');
        }
        resolvedWard = areaRecord.ward as typeof resolvedWard;
        resolvedAreaId = areaRecord.id;
        resolvedAreaLabel = areaRecord.name;
      } else if (resolvedWard) {
        const matchedArea = resolvedWard.areas.find(
          (a) => a.name.toLowerCase() === input.area.trim().toLowerCase()
        );
        if (matchedArea) {
          if (matchedArea.status !== 'ACTIVE') {
            throw new BadRequestError('Selected area is inactive', 'INACTIVE_AREA');
          }
          resolvedAreaId = matchedArea.id;
          resolvedAreaLabel = matchedArea.name;
        }
      }

      // Verify optional uploaded evidence belongs to this citizen before linking
      if (input.beforeEvidenceId) {
        const ev = await evidenceRepository.findByIdWithComplaint(
          tx,
          auth.tenantId,
          input.beforeEvidenceId
        );
        if (!ev || ev.uploadedById !== auth.userId) {
          throw new BadRequestError('Invalid evidence attachment reference', 'INVALID_EVIDENCE');
        }
      }

      const reference = generateUniqueReference('NMC');
      const wardLabel = resolvedWard
        ? `${resolvedWard.code} — ${resolvedWard.name}`
        : input.ward;

      const complaint = await complaintRepository.createWithInitialHistory(tx, {
        tenantId: auth.tenantId,
        reference,
        citizenId: auth.userId,
        wardId: resolvedWard?.id ?? null,
        areaId: resolvedAreaId,
        wardLabel,
        areaLabel: resolvedAreaLabel,
        zone: resolvedWard?.zone ?? NMC_DIVISIONS.find(division => division === input.ward) ?? 'Zone A',
        categoryId: masterCategory?.id ?? null,
        categoryKey: masterCategory?.key ?? input.categoryKey,
        categoryLabel: masterCategory?.label ?? input.categoryLabel ?? input.title,
        wasteType: input.wasteType,
        title: input.title,
        description: input.description,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        idempotencyKey: options.idempotencyKey ?? null,
        actorName: auth.name,
      });

      if (input.beforeEvidenceId) {
        await evidenceRepository.linkToComplaint(
          tx,
          auth.tenantId,
          input.beforeEvidenceId,
          complaint.id,
          'BEFORE'
        );
      }

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'COMPLAINT_SUBMITTED',
        targetEntity: complaint.reference,
        summary: `${complaint.categoryLabel} reported in ${complaint.wardLabel} (${complaint.areaLabel}).`,
        requestId: options.requestId,
      });

      const reloaded = await complaintRepository.findById(tx, auth.tenantId, complaint.id);
      return { complaint: reloaded ?? complaint, isReplay: false };
    });

    if (!created.isReplay && created.complaint.wasteType === 'HOSPITAL') {
      await notificationService.emitSafe({
        tenantId: auth.tenantId,
        recipientRole: 'ADMIN',
        title: `Critical Bio-Medical Waste Alert: ${created.complaint.reference}`,
        message: `Hospital / Biomedical hazard logged in ${created.complaint.wardLabel} (${created.complaint.areaLabel}). Dedicated containment dispatch & audit verification required.`,
        severity: 'critical',
        category: 'SYSTEM_CRITICAL',
        actionRoute: 'admin-audit',
        actionLabel: 'Inspect Audit Log',
        relatedEntityId: created.complaint.reference,
      });
    }

    return serializeComplaint(created.complaint, auth.role);
  },

  async listCitizenComplaints(
    auth: AuthContext,
    query: {
      status?: ComplaintStatus;
      categoryKey?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { items, total } = await runWithTenant(auth.tenantId, (tx) =>
      complaintRepository.listCitizenComplaints(tx, auth.tenantId, auth.userId, {
        status: query.status,
        categoryKey: query.categoryKey,
        search: query.search,
        skip,
        take: limit,
      })
    );

    return {
      complaints: items.map((c) => serializeComplaint(c, auth.role)),
      meta: buildPaginationMeta(page, limit, total),
    };
  },

  async getComplaintById(auth: AuthContext, complaintId: string) {
    const complaint = await runWithTenant(auth.tenantId, (tx) =>
      complaintRepository.findById(tx, auth.tenantId, complaintId)
    );
    if (!complaint) {
      throw new NotFoundError('Complaint not found');
    }

    // Object-level authorization check (FR-CMP-07, FR-DRV-01)
    if (auth.role === 'CITIZEN' && complaint.citizenId !== auth.userId) {
      throw new NotFoundError('Complaint not found');
    }
    if (auth.role === 'DRIVER' && complaint.assignedDriverId !== auth.userId) {
      throw new NotFoundError('Complaint not found');
    }

    return serializeComplaint(complaint, auth.role);
  },

  async getComplaintHistory(auth: AuthContext, complaintId: string) {
    const detail = await this.getComplaintById(auth, complaintId);
    return detail.timeline;
  },

  async withdrawCitizenComplaint(
    auth: AuthContext,
    complaintId: string,
    requestId?: string
  ) {
    return runWithTenant(auth.tenantId, async (tx) => {
      const target = await complaintRepository.findById(tx, auth.tenantId, complaintId);
      if (!target || target.citizenId !== auth.userId) {
        throw new NotFoundError('Complaint not found');
      }

      if (target.status !== 'SUBMITTED') {
        throw new UnprocessableError(
          'Only newly submitted complaints awaiting review can be withdrawn'
        );
      }

      const updatedCount = await complaintRepository.softDeleteIfSubmitted(
        tx,
        auth.tenantId,
        target.id
      );
      if (updatedCount === 0) {
        throw new ConflictError('Complaint status changed before withdrawal could complete');
      }

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'COMPLAINT_DELETED',
        targetEntity: target.reference,
        summary: `Citizen withdrew newly submitted complaint ${target.reference} (${target.wardLabel}).`,
        tone: 'warning',
        requestId,
      });

      return { deleted: true, reference: target.reference };
    });
  },

  async submitFeedback(
    auth: AuthContext,
    complaintId: string,
    input: { rating: FeedbackRating; comment: string },
    requestId?: string
  ) {
    return runWithTenant(auth.tenantId, async (tx) => {
      const target = await complaintRepository.findById(tx, auth.tenantId, complaintId);
      if (!target || target.citizenId !== auth.userId) {
        throw new NotFoundError('Complaint not found');
      }

      if (target.status !== 'RESOLVED') {
        throw new UnprocessableError('Feedback is only allowed after the complaint is RESOLVED');
      }

      if (target.feedback) {
        throw new ConflictError('Feedback has already been submitted for this complaint');
      }

      const feedback = await complaintRepository.createFeedback(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        citizenId: auth.userId,
        rating: input.rating,
        comment: input.comment,
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'FEEDBACK_SUBMITTED',
        targetEntity: target.reference,
        summary: `Citizen rated resolution as "${input.rating}".`,
        requestId,
      });

      return feedback;
    });
  },
};
