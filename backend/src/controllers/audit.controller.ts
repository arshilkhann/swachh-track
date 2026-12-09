import { Request, Response } from 'express';
import { auditService } from '../services/audit.service';

export const auditController = {
  async search(req: Request, res: Response): Promise<void> {
    const result = await auditService.search(req.auth!.tenantId, {
      action: req.query.action as string | undefined,
      actor: req.query.actor as string | undefined,
      target: req.query.target as string | undefined,
      search: req.query.search as string | undefined,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 25),
    });
    res.status(200).json({
      success: true,
      data: { logs: result.logs },
      meta: result.meta,
    });
  },
};
