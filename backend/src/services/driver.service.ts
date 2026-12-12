import { runWithTenant } from '../config/database';
import { canTransitionComplaintStatus, STATUS_TONE_MAP } from '../constants';
import { AuthContext } from '../middlewares/auth.middleware';
import { auditRepository } from '../repositories/audit.repository';
import { complaintRepository } from '../repositories/complaint.repository';
import { evidenceRepository } from '../repositories/evidence.repository';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnprocessableError,
} from '../utils/errors';
import { serializeComplaint } from '../utils/serializers';
import { notificationService } from './notification.service';
import { CHECK_IN_RADIUS_METRES, distanceMetres, verifyTaskTag } from '../utils/checkIn';

export const driverService = {
  async listMyTasks(auth: AuthContext) {
    const tasks = await runWithTenant(auth.tenantId, (tx) =>
      complaintRepository.listDriverTasks(tx, auth.tenantId, auth.userId)
    );
    return tasks.map((c) => serializeComplaint(c, auth.role));
  },

  async startTask(auth: AuthContext, complaintId: string, checkIn: {
    qrCode: string; latitude: number; longitude: number; accuracy: number;
  }, requestId?: string) {
    return runWithTenant(auth.tenantId, async (tx) => {
      const target = await complaintRepository.findById(tx, auth.tenantId, complaintId);
      if (!target || target.assignedDriverId !== auth.userId) {
        throw new NotFoundError('Assigned task not found');
      }

      const stop = verifyTaskTag(target, checkIn.qrCode);
      if (!stop) throw new BadRequestError('This QR does not belong to your assigned task');
      if (distanceMetres(stop.latitude, stop.longitude, checkIn.latitude, checkIn.longitude) > CHECK_IN_RADIUS_METRES) {
        throw new BadRequestError('Move within 150 metres of the task stop and scan again');
      }

      // Duplicate check-ins do not create duplicate history transitions.
      if (target.status === 'IN_PROGRESS') {
        return serializeComplaint(target, auth.role);
      }

      if (!canTransitionComplaintStatus(target.status, 'IN_PROGRESS')) {
        throw new UnprocessableError(
          `Cannot start task in ${target.status} state`
        );
      }

      const updatedCount = await complaintRepository.updateComplaintConditional(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        allowedFromStatuses: ['ASSIGNED'],
        data: {
          status: 'IN_PROGRESS',
          startedAt: target.startedAt ?? new Date(),
        },
      });

      if (updatedCount === 0) {
        throw new ConflictError('Task status changed concurrently; please refresh');
      }

      await complaintRepository.appendHistory(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        previousStatus: 'ASSIGNED',
        newStatus: 'IN_PROGRESS',
        statusLabel: 'IN_PROGRESS',
        tone: STATUS_TONE_MAP.IN_PROGRESS,
        description: `Driver ${auth.name} passed the task QR and location checks and started cleanup.`,
        actorId: auth.userId,
        actorName: auth.name,
        actorRole: auth.role,
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'TASK_STARTED',
        targetEntity: target.reference,
        summary: `Driver passed the task QR and location checks (GPS accuracy ${Math.round(checkIn.accuracy)} m).`,
        requestId,
      });

      const reloaded = await complaintRepository.findById(tx, auth.tenantId, target.id);
      return serializeComplaint(reloaded!, auth.role);
    });
  },

  async submitCompletionEvidence(
    auth: AuthContext,
    complaintId: string,
    input: { evidenceId: string; photoName?: string; photoMeta?: string; note: string },
    requestId?: string
  ) {
    const result = await runWithTenant(auth.tenantId, async (tx) => {
      const target = await complaintRepository.findById(tx, auth.tenantId, complaintId);
      if (!target || target.assignedDriverId !== auth.userId) {
        throw new NotFoundError('Assigned task not found');
      }

      if (!canTransitionComplaintStatus(target.status, 'PENDING_VERIFICATION')) {
        throw new UnprocessableError(
          `Cannot submit completion evidence from ${target.status} state`
        );
      }

      const ev = await evidenceRepository.findByIdWithComplaint(
        tx,
        auth.tenantId,
        input.evidenceId
      );
      if (!ev || ev.uploadedById !== auth.userId || ev.kind !== 'AFTER' || (ev.complaintId && ev.complaintId !== target.id)) {
        throw new BadRequestError('Invalid completion evidence attachment', 'INVALID_EVIDENCE');
      }
      await evidenceRepository.linkToComplaint(
        tx,
        auth.tenantId,
        ev.id,
        target.id,
        'AFTER'
      );

      const updatedCount = await complaintRepository.updateComplaintConditional(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        allowedFromStatuses: ['IN_PROGRESS'],
        data: {
          status: 'PENDING_VERIFICATION',
          driverCompletionNote: input.note,
          submittedVerifyAt: new Date(),
        },
      });

      if (updatedCount === 0) {
        throw new ConflictError('Task status changed concurrently; please refresh');
      }

      await complaintRepository.appendHistory(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        previousStatus: 'IN_PROGRESS',
        newStatus: 'PENDING_VERIFICATION',
        statusLabel: 'PENDING_VERIFICATION',
        tone: STATUS_TONE_MAP.PENDING_VERIFICATION,
        description: `Driver ${auth.name} submitted completion evidence${input.photoName ? ` (${input.photoName})` : ''} for supervisor verification.`,
        actorId: auth.userId,
        actorName: auth.name,
        actorRole: auth.role,
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'EVIDENCE_SUBMITTED',
        targetEntity: target.reference,
        summary: `Completion evidence uploaded for supervisor verification.`,
        requestId,
      });

      const reloaded = await complaintRepository.findById(tx, auth.tenantId, target.id);
      return reloaded!;
    });

    await notificationService.emitSafe({
      tenantId: auth.tenantId,
      recipientRole: 'SUPERVISOR',
      title: `Verification Ready: ${result.reference}`,
      message: `Driver ${auth.name} submitted completion evidence for ${result.wardLabel} (${result.areaLabel}).`,
      severity: 'info',
      category: 'COMPLAINT_UPDATE',
      actionRoute: 'supervisor-verify',
      actionLabel: 'Review Evidence',
      relatedEntityId: result.id,
    });

    return serializeComplaint(result, auth.role);
  },

  async reportBlocker(
    auth: AuthContext,
    complaintId: string,
    reason: string,
    requestId?: string
  ) {
    const result = await runWithTenant(auth.tenantId, async (tx) => {
      const target = await complaintRepository.findById(tx, auth.tenantId, complaintId);
      if (!target || target.assignedDriverId !== auth.userId) {
        throw new NotFoundError('Assigned task not found');
      }

      if (target.status === 'RESOLVED' || target.status === 'REJECTED') {
        throw new UnprocessableError('Cannot report a blocker on a closed complaint');
      }

      const updatedCount = await complaintRepository.updateComplaintConditional(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        allowedFromStatuses: [target.status],
        data: { blockerNote: reason },
      });

      if (updatedCount === 0) {
        throw new ConflictError('Task status changed concurrently; please refresh');
      }

      await complaintRepository.appendHistory(tx, {
        tenantId: auth.tenantId,
        complaintId: target.id,
        previousStatus: target.status,
        newStatus: target.status,
        statusLabel: 'BLOCKER_REPORTED',
        tone: 'warning',
        description: `Driver ${auth.name} reported field blocker: ${reason}`,
        reason,
        actorId: auth.userId,
        actorName: auth.name,
        actorRole: auth.role,
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'BLOCKER_REPORTED',
        targetEntity: target.reference,
        summary: reason,
        reason,
        tone: 'warning',
        requestId,
      });

      const reloaded = await complaintRepository.findById(tx, auth.tenantId, target.id);
      return reloaded!;
    });

    await notificationService.emitSafe({
      tenantId: auth.tenantId,
      recipientRole: 'ADMIN',
      title: `Field Route Blocker: ${result.reference}`,
      message: `Driver ${auth.name} reported operational blocker in ${result.wardLabel}: ${reason}`,
      severity: 'warning',
      category: 'SYSTEM_CRITICAL',
      actionRoute: 'admin-audit',
      actionLabel: 'Open Audit Log',
      relatedEntityId: result.reference,
    });

    return serializeComplaint(result, auth.role);
  },
};
