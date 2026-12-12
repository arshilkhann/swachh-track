import { ComplaintStatus, PriorityLevel } from '@prisma/client';
import { runWithTenant } from '../config/database';
import { canTransitionComplaintStatus, STATUS_TONE_MAP } from '../constants';
import { AuthContext } from '../middlewares/auth.middleware';
import { auditRepository } from '../repositories/audit.repository';
import { complaintRepository } from '../repositories/complaint.repository';
import { masterDataRepository } from '../repositories/masterData.repository';
import { userRepository } from '../repositories/user.repository';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnprocessableError,
} from '../utils/errors';
import { buildPaginationMeta, parsePagination } from '../utils/pagination';
import { serializeComplaint } from '../utils/serializers';
import { notificationService } from './notification.service';
import { createTaskTag } from '../utils/checkIn';

export const operationsService = {
  async createCheckInTag(auth: AuthContext, id: string, location: { latitude: number; longitude: number }) {
    return runWithTenant(auth.tenantId, async tx => {
      const task = await complaintRepository.findById(tx, auth.tenantId, id);
      if (!task) throw new NotFoundError('Complaint not found');
      if (!task.assignedDriverId || task.status !== 'ASSIGNED') {
        throw new UnprocessableError('Assign the task to a driver before creating its QR tag');
      }
      return createTaskTag(task, location.latitude, location.longitude);
    });
  },

  async getQueue(
    auth: AuthContext,
    query: {
      status?: ComplaintStatus | 'ALL' | 'ALL_ACTIVE';
      ward?: string;
      categoryKey?: string;
      priority?: PriorityLevel;
      fromDate?: string;
      toDate?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { items, total, groupedCounts } = await runWithTenant(auth.tenantId, (tx) =>
      complaintRepository.listOperationsQueue(tx, auth.tenantId, {
        status: query.status ?? 'ALL_ACTIVE',
        ward: query.ward,
        categoryKey: query.categoryKey,
        priority: query.priority,
        fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
        toDate: query.toDate ? new Date(query.toDate) : undefined,
        search: query.search,
        skip,
        take: limit,
      })
    );

    const counts: Record<string, number> = {
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      PENDING_VERIFICATION: 0,
      RESOLVED: 0,
      REJECTED: 0,
    };
    for (const row of groupedCounts) {
      counts[row.status] = row._count._all;
    }

    return {
      complaints: items.map((c) => serializeComplaint(c, auth.role)),
      counts,
      meta: buildPaginationMeta(page, limit, total),
    };
  },

  async reviewComplaint(
    auth: AuthContext,
    complaintId: string,
    input: { priority?: PriorityLevel; moveToUnderReview?: boolean; internalNote?: string },
    requestId?: string
  ) {
    return runWithTenant(auth.tenantId, async (tx) => {
      const target = await complaintRepository.findById(tx, auth.tenantId, complaintId);
      if (!target) throw new NotFoundError('Complaint not found');

      const shouldTransition =
        input.moveToUnderReview === true && target.status === 'SUBMITTED';

      if (input.moveToUnderReview && !canTransitionComplaintStatus(target.status, 'UNDER_REVIEW')) {
        if (target.status !== 'UNDER_REVIEW') {
          throw new UnprocessableError(
            `Cannot move complaint from ${target.status} to UNDER_REVIEW`
          );
        }
      }

      const nextStatus: ComplaintStatus = shouldTransition ? 'UNDER_REVIEW' : target.status;

      const updatedCount = await complaintRepository.updateComplaintConditional(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        allowedFromStatuses: [target.status],
        data: {
          ...(input.priority ? { priority: input.priority } : {}),
          ...(input.internalNote !== undefined ? { internalNotes: input.internalNote } : {}),
          ...(shouldTransition
            ? { status: 'UNDER_REVIEW', reviewedAt: new Date() }
            : {}),
        },
      });

      if (updatedCount === 0) {
        throw new ConflictError('Complaint changed concurrently; please refresh');
      }

      if (shouldTransition) {
        await complaintRepository.appendHistory(tx, {
          tenantId: auth.tenantId,
          complaintId: target.id,
          previousStatus: target.status,
          newStatus: 'UNDER_REVIEW',
          statusLabel: 'UNDER_REVIEW',
          tone: STATUS_TONE_MAP.UNDER_REVIEW,
          description: `${auth.role} ${auth.name} opened case for review${input.priority ? ` (Priority: ${input.priority})` : ''}.`,
          actorId: auth.userId,
          actorName: auth.name,
          actorRole: auth.role,
        });
      }

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: shouldTransition ? 'COMPLAINT_REVIEWED' : 'COMPLAINT_PRIORITY_UPDATED',
        targetEntity: target.reference,
        summary: `Status: ${nextStatus}${input.priority ? `, Priority: ${input.priority}` : ''}.`,
        requestId,
      });

      const reloaded = await complaintRepository.findById(tx, auth.tenantId, target.id);
      return serializeComplaint(reloaded!, auth.role);
    });
  },

  async assignComplaint(
    auth: AuthContext,
    complaintId: string,
    input: {
      driverId: string;
      vehicleId?: string;
      vehicleReg?: string;
      priority?: PriorityLevel;
      reason?: string;
    },
    requestId?: string
  ) {
    const result = await runWithTenant(auth.tenantId, async (tx) => {
      const target = await complaintRepository.findById(tx, auth.tenantId, complaintId);
      if (!target) throw new NotFoundError('Complaint not found');

      if (!canTransitionComplaintStatus(target.status, 'ASSIGNED')) {
        throw new UnprocessableError(
          `Cannot assign complaint in ${target.status} state`
        );
      }

      const isReassignment =
        target.status === 'ASSIGNED' || target.status === 'IN_PROGRESS';
      if (isReassignment && !input.reason) {
        throw new BadRequestError(
          'A reason is required when reassigning an active task',
          'REASSIGN_REASON_REQUIRED'
        );
      }

      const driver = await userRepository.findById(tx, auth.tenantId, input.driverId);
      if (!driver || driver.role !== 'DRIVER' || driver.status !== 'ACTIVE') {
        throw new ConflictError('Selected driver is inactive or ineligible for assignment');
      }

      const vehicle = await masterDataRepository.findVehicleByIdOrReg(tx, auth.tenantId, {
        vehicleId: input.vehicleId,
        vehicleReg: input.vehicleReg,
      });
      if (!vehicle || vehicle.status !== 'ACTIVE') {
        throw new ConflictError(
          'Selected vehicle is unavailable or in maintenance'
        );
      }

      const updatedCount = await complaintRepository.updateComplaintConditional(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        allowedFromStatuses: [target.status],
        data: {
          status: 'ASSIGNED',
          priority: input.priority ?? target.priority,
          assignedDriverId: driver.id,
          assignedVehicleId: vehicle.id,
          assignedVehicleReg: vehicle.registration,
          assignedAt: target.assignedAt ?? new Date(),
        },
      });

      if (updatedCount === 0) {
        throw new ConflictError(
          'Complaint was modified concurrently by another supervisor; please refresh'
        );
      }

      if (isReassignment) {
        await complaintRepository.closeActiveAssignments(
          tx,
          auth.tenantId,
          target.id,
          'REASSIGNED'
        );
      }

      await complaintRepository.createAssignment(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        driverId: driver.id,
        vehicleId: vehicle.id,
        assignedById: auth.userId,
        reason: input.reason ?? null,
      });

      const appliedPriority = input.priority ?? target.priority;
      await complaintRepository.appendHistory(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        previousStatus: target.status,
        newStatus: 'ASSIGNED',
        statusLabel: 'ASSIGNED',
        tone: STATUS_TONE_MAP.ASSIGNED,
        description: isReassignment
          ? `Reassigned to Driver ${driver.name} (Vehicle ${vehicle.registration}). Reason: ${input.reason}`
          : `Assigned to Driver ${driver.name} (Vehicle ${vehicle.registration}). Priority: ${appliedPriority}.`,
        reason: input.reason ?? null,
        actorId: auth.userId,
        actorName: auth.name,
        actorRole: auth.role,
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: isReassignment ? 'TASK_REASSIGNED' : 'TASK_ASSIGNED',
        targetEntity: target.reference,
        summary: `Assigned to ${driver.name} (${vehicle.registration}) · Priority ${appliedPriority}.`,
        reason: input.reason ?? null,
        requestId,
      });

      const reloaded = await complaintRepository.findById(tx, auth.tenantId, target.id);
      return {
        complaint: reloaded!,
        driverId: driver.id,
        vehicleReg: vehicle.registration,
      };
    });

    await notificationService.emitSafe({
      tenantId: auth.tenantId,
      recipientRole: 'DRIVER',
      recipientUserId: result.driverId,
      title: `New Task Assigned: ${result.complaint.reference}`,
      message: `${result.complaint.categoryLabel} in ${result.complaint.wardLabel} (${result.complaint.areaLabel}) assigned with vehicle ${result.vehicleReg}.`,
      severity: 'info',
      category: 'COMPLAINT_UPDATE',
      actionRoute: 'driver-tasks',
      actionLabel: 'Open My Tasks',
      relatedEntityId: result.complaint.id,
    });

    return serializeComplaint(result.complaint, auth.role);
  },

  async rejectComplaint(
    auth: AuthContext,
    complaintId: string,
    reason: string,
    requestId?: string
  ) {
    const result = await runWithTenant(auth.tenantId, async (tx) => {
      const target = await complaintRepository.findById(tx, auth.tenantId, complaintId);
      if (!target) throw new NotFoundError('Complaint not found');

      if (!canTransitionComplaintStatus(target.status, 'REJECTED')) {
        throw new UnprocessableError(
          `Cannot reject complaint in ${target.status} state`
        );
      }

      const updatedCount = await complaintRepository.updateComplaintConditional(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        allowedFromStatuses: ['SUBMITTED', 'UNDER_REVIEW'],
        data: {
          status: 'REJECTED',
          rejectionReason: reason,
          rejectedAt: new Date(),
        },
      });

      if (updatedCount === 0) {
        throw new ConflictError('Complaint state changed concurrently; please refresh');
      }

      await complaintRepository.appendHistory(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        previousStatus: target.status,
        newStatus: 'REJECTED',
        statusLabel: 'REJECTED',
        tone: STATUS_TONE_MAP.REJECTED,
        description: `Rejected by ${auth.role} ${auth.name}: ${reason}`,
        reason,
        actorId: auth.userId,
        actorName: auth.name,
        actorRole: auth.role,
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'COMPLAINT_REJECTED',
        targetEntity: target.reference,
        summary: `Reason: ${reason}`,
        reason,
        tone: 'error',
        requestId,
      });

      const reloaded = await complaintRepository.findById(tx, auth.tenantId, target.id);
      return reloaded!;
    });

    await notificationService.emitSafe({
      tenantId: auth.tenantId,
      recipientRole: 'CITIZEN',
      recipientUserId: result.citizenId,
      title: `Complaint Update: ${result.reference}`,
      message: `Your complaint was declined with reason: ${reason}`,
      severity: 'warning',
      category: 'COMPLAINT_UPDATE',
      actionRoute: 'citizen-detail',
      actionLabel: 'View Details',
      relatedEntityId: result.id,
    });

    return serializeComplaint(result, auth.role);
  },

  async verifyResolution(
    auth: AuthContext,
    complaintId: string,
    note?: string,
    requestId?: string
  ) {
    const result = await runWithTenant(auth.tenantId, async (tx) => {
      const target = await complaintRepository.findById(tx, auth.tenantId, complaintId);
      if (!target) throw new NotFoundError('Complaint not found');

      if (!canTransitionComplaintStatus(target.status, 'RESOLVED')) {
        throw new UnprocessableError(
          `Cannot verify and resolve complaint from ${target.status} state`
        );
      }

      if (!target.evidences.some(evidence => evidence.kind === 'AFTER')) {
        throw new UnprocessableError('Upload completion evidence before verifying this complaint');
      }

      const updatedCount = await complaintRepository.updateComplaintConditional(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        allowedFromStatuses: ['PENDING_VERIFICATION'],
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
        },
      });

      if (updatedCount === 0) {
        throw new ConflictError('Complaint state changed concurrently; please refresh');
      }

      await complaintRepository.closeActiveAssignments(
        tx,
        auth.tenantId,
        target.id,
        'COMPLETED'
      );

      await complaintRepository.appendHistory(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        previousStatus: target.status,
        newStatus: 'RESOLVED',
        statusLabel: 'RESOLVED',
        tone: STATUS_TONE_MAP.RESOLVED,
        description: `${auth.role} ${auth.name} verified completion evidence.${note ? ` Note: ${note}` : ''}`,
        reason: note ?? null,
        actorId: auth.userId,
        actorName: auth.name,
        actorRole: auth.role,
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'RESOLUTION_VERIFIED',
        targetEntity: target.reference,
        summary: 'Completion evidence verified; complaint marked RESOLVED.',
        reason: note ?? null,
        tone: 'success',
        requestId,
      });

      const reloaded = await complaintRepository.findById(tx, auth.tenantId, target.id);
      return reloaded!;
    });

    await notificationService.emitSafe({
      tenantId: auth.tenantId,
      recipientRole: 'CITIZEN',
      recipientUserId: result.citizenId,
      title: `Complaint Resolved: ${result.reference}`,
      message: `Municipal supervisor verified completion evidence. Share your feedback in the portal.`,
      severity: 'success',
      category: 'COMPLAINT_UPDATE',
      actionRoute: 'citizen-detail',
      actionLabel: 'Give Feedback',
      relatedEntityId: result.id,
    });

    return serializeComplaint(result, auth.role);
  },

  async returnVerification(
    auth: AuthContext,
    complaintId: string,
    reason: string,
    requestId?: string
  ) {
    const result = await runWithTenant(auth.tenantId, async (tx) => {
      const target = await complaintRepository.findById(tx, auth.tenantId, complaintId);
      if (!target) throw new NotFoundError('Complaint not found');

      if (!canTransitionComplaintStatus(target.status, 'IN_PROGRESS')) {
        throw new UnprocessableError(
          `Cannot return complaint for rework from ${target.status} state`
        );
      }

      const updatedCount = await complaintRepository.updateComplaintConditional(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        allowedFromStatuses: ['PENDING_VERIFICATION'],
        data: {
          status: 'IN_PROGRESS',
          returnReason: reason,
        },
      });

      if (updatedCount === 0) {
        throw new ConflictError('Complaint state changed concurrently; please refresh');
      }

      await complaintRepository.appendHistory(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        previousStatus: target.status,
        newStatus: 'IN_PROGRESS',
        statusLabel: 'RETURNED_TO_DRIVER',
        tone: 'warning',
        description: `${auth.role} ${auth.name} returned evidence: ${reason}`,
        reason,
        actorId: auth.userId,
        actorName: auth.name,
        actorRole: auth.role,
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'EVIDENCE_RETURNED',
        targetEntity: target.reference,
        summary: `Returned to driver: ${reason}`,
        reason,
        tone: 'warning',
        requestId,
      });

      const reloaded = await complaintRepository.findById(tx, auth.tenantId, target.id);
      return reloaded!;
    });

    if (result.assignedDriverId) {
      await notificationService.emitSafe({
        tenantId: auth.tenantId,
        recipientRole: 'DRIVER',
        recipientUserId: result.assignedDriverId,
        title: `Verification Returned: ${result.reference}`,
        message: `Supervisor returned task for rework: ${reason}`,
        severity: 'warning',
        category: 'COMPLAINT_UPDATE',
        actionRoute: 'driver-detail',
        actionLabel: 'Review Task',
        relatedEntityId: result.id,
      });
    }

    return serializeComplaint(result, auth.role);
  },
};
