import { ComplaintStatus, PriorityLevel } from '@prisma/client';
import { Request, Response } from 'express';
import { operationsService } from '../services/operations.service';

export const operationsController = {
  async createCheckInTag(req: Request, res: Response): Promise<void> {
    const qrCode = await operationsService.createCheckInTag(req.auth!, String(req.params.id), req.body);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: { qrCode } });
  },

  async getQueue(req: Request, res: Response): Promise<void> {
    const result = await operationsService.getQueue(req.auth!, {
      status: req.query.status as ComplaintStatus | 'ALL' | 'ALL_ACTIVE' | undefined,
      ward: req.query.ward as string | undefined,
      categoryKey: req.query.categoryKey as string | undefined,
      priority: req.query.priority as PriorityLevel | undefined,
      fromDate: req.query.fromDate as string | undefined,
      toDate: req.query.toDate as string | undefined,
      search: req.query.search as string | undefined,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 20),
    });
    res.status(200).json({
      success: true,
      data: { complaints: result.complaints, counts: result.counts },
      meta: result.meta,
    });
  },

  async review(req: Request, res: Response): Promise<void> {
    const complaint = await operationsService.reviewComplaint(
      req.auth!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    res.status(200).json({ success: true, data: { complaint } });
  },

  async assign(req: Request, res: Response): Promise<void> {
    const complaint = await operationsService.assignComplaint(
      req.auth!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    res.status(200).json({ success: true, data: { complaint } });
  },

  async reject(req: Request, res: Response): Promise<void> {
    const complaint = await operationsService.rejectComplaint(
      req.auth!,
      String(req.params.id),
      req.body.reason,
      req.requestId
    );
    res.status(200).json({ success: true, data: { complaint } });
  },

  async verify(req: Request, res: Response): Promise<void> {
    const complaint = await operationsService.verifyResolution(
      req.auth!,
      String(req.params.id),
      req.body?.note,
      req.requestId
    );
    res.status(200).json({ success: true, data: { complaint } });
  },

  async returnWork(req: Request, res: Response): Promise<void> {
    const complaint = await operationsService.returnVerification(
      req.auth!,
      String(req.params.id),
      req.body.reason,
      req.requestId
    );
    res.status(200).json({ success: true, data: { complaint } });
  },
};
