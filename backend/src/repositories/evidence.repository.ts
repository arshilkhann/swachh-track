import { EvidenceKind } from '@prisma/client';
import { DbClient } from '../config/database';

export const evidenceRepository = {
  async create(
    db: DbClient,
    data: {
      tenantId: string;
      complaintId?: string | null;
      uploadedById: string;
      kind: EvidenceKind;
      storageKey: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
      metaText?: string | null;
    }
  ) {
    return db.evidenceAttachment.create({ data });
  },

  async findByIdWithComplaint(db: DbClient, tenantId: string, evidenceId: string) {
    return db.evidenceAttachment.findFirst({
      where: { id: evidenceId, tenantId },
      include: {
        complaint: {
          select: {
            id: true,
            citizenId: true,
            assignedDriverId: true,
            deletedAt: true,
          },
        },
      },
    });
  },

  async linkToComplaint(
    db: DbClient,
    tenantId: string,
    evidenceId: string,
    complaintId: string,
    kind: EvidenceKind
  ) {
    const existing = await db.evidenceAttachment.findFirst({
      where: { id: evidenceId, tenantId },
    });
    if (!existing) return null;
    return db.evidenceAttachment.update({
      where: { id: existing.id },
      data: { complaintId, kind },
    });
  },
};
