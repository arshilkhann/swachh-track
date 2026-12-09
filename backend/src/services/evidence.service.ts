import { EvidenceKind } from '@prisma/client';
import { runWithTenant } from '../config/database';
import { AuthContext } from '../middlewares/auth.middleware';
import { auditRepository } from '../repositories/audit.repository';
import { evidenceRepository } from '../repositories/evidence.repository';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { verifyImageMagicBytes } from '../utils/fileValidation';
import { storageProvider } from '../utils/storage';

export const evidenceService = {
  async upload(
    auth: AuthContext,
    file: Express.Multer.File | undefined,
    params: { kind?: EvidenceKind; complaintId?: string; metaText?: string },
    requestId?: string
  ) {
    if (!file) {
      throw new BadRequestError('No image file uploaded', 'FILE_REQUIRED');
    }

    if (!verifyImageMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestError(
        'Unsupported or corrupted image file. Allowed types: JPEG, PNG, WEBP.',
        'INVALID_FILE_TYPE'
      );
    }

    const kind: EvidenceKind = params.kind === 'AFTER' ? 'AFTER' : 'BEFORE';
    const storageKey = await storageProvider.save({
      tenantId: auth.tenantId,
      buffer: file.buffer,
      mimeType: file.mimetype,
    });

    try {
      const record = await runWithTenant(auth.tenantId, async (tx) => {
        const created = await evidenceRepository.create(tx, {
          tenantId: auth.tenantId,
          complaintId: params.complaintId ?? null,
          uploadedById: auth.userId,
          kind,
          storageKey,
          originalName: file.originalname.slice(0, 200),
          mimeType: file.mimetype,
          sizeBytes: file.size,
          metaText: params.metaText ?? null,
        });

        await auditRepository.append(tx, {
          tenantId: auth.tenantId,
          actorId: auth.userId,
          actorLabel: `${auth.name} (${auth.role})`,
          action: 'EVIDENCE_UPLOADED',
          targetEntity: created.id,
          summary: `Uploaded ${kind} evidence "${created.originalName}" (${created.sizeBytes} bytes).`,
          requestId,
        });

        return created;
      });

      return {
        id: record.id,
        kind: record.kind,
        fileName: record.originalName,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
        metaText: record.metaText ?? undefined,
        url: `/api/v1/evidence/${record.id}/file`,
      };
    } catch (err) {
      // Clean up orphaned file if DB persistence fails (PRD §10)
      await storageProvider.remove(storageKey);
      throw err;
    }
  },

  async getAuthorizedFile(auth: AuthContext, evidenceId: string, requestId?: string) {
    const evidence = await runWithTenant(auth.tenantId, async (tx) => {
      const record = await evidenceRepository.findByIdWithComplaint(
        tx,
        auth.tenantId,
        evidenceId
      );
      if (!record || record.complaint?.deletedAt) {
        throw new NotFoundError('Evidence file not found');
      }

      // Object-level authorization:
      // - SUPERVISOR / ADMIN: any tenant evidence
      // - CITIZEN: only own complaint or own unlinked upload
      // - DRIVER: only assigned complaint or own upload
      const isAuthorized =
        auth.role === 'SUPERVISOR' ||
        auth.role === 'ADMIN' ||
        (auth.role === 'CITIZEN' &&
          (record.complaint?.citizenId === auth.userId ||
            (!record.complaint && record.uploadedById === auth.userId))) ||
        (auth.role === 'DRIVER' &&
          (record.complaint?.assignedDriverId === auth.userId ||
            record.uploadedById === auth.userId));

      if (!isAuthorized) {
        throw new NotFoundError('Evidence file not found');
      }

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'EVIDENCE_ACCESSED',
        targetEntity: record.id,
        summary: `Authorized download of ${record.kind} evidence (${record.originalName}).`,
        requestId,
      });

      return record;
    });

    const buffer = await storageProvider.read(evidence.storageKey);
    return {
      buffer,
      mimeType: evidence.mimeType,
      fileName: evidence.originalName,
    };
  },
};
