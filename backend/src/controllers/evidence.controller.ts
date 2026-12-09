import { EvidenceKind } from '@prisma/client';
import { Request, Response } from 'express';
import { evidenceService } from '../services/evidence.service';

export const evidenceController = {
  async upload(req: Request, res: Response): Promise<void> {
    const kind = req.body?.kind === 'AFTER' ? EvidenceKind.AFTER : EvidenceKind.BEFORE;
    const evidence = await evidenceService.upload(
      req.auth!,
      req.file,
      {
        kind,
        complaintId: typeof req.body?.complaintId === 'string' ? req.body.complaintId : undefined,
        metaText: typeof req.body?.meta === 'string' ? req.body.meta : undefined,
      },
      req.requestId
    );
    res.status(201).json({ success: true, data: { evidence } });
  },

  async downloadFile(req: Request, res: Response): Promise<void> {
    const file = await evidenceService.getAuthorizedFile(
      req.auth!,
      String(req.params.id),
      req.requestId
    );
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${file.fileName.replace(/["\\]/g, '')}"`
    );
    res.status(200).send(file.buffer);
  },
};
