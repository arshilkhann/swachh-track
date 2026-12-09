import { ComplaintStatus } from '@prisma/client';
import { Request, Response } from 'express';
import { complaintService } from '../services/complaint.service';

export const complaintController = {
  async create(req: Request, res: Response): Promise<void> {
    const idempotencyKey = req.header('idempotency-key') || undefined;
    const complaint = await complaintService.submitComplaint(req.auth!, req.body, {
      idempotencyKey,
      requestId: req.requestId,
    });
    res.status(201).json({ success: true, data: { complaint } });
  },

  async list(req: Request, res: Response): Promise<void> {
    const result = await complaintService.listCitizenComplaints(req.auth!, {
      status: req.query.status as ComplaintStatus | undefined,
      categoryKey: req.query.categoryKey as string | undefined,
      search: req.query.search as string | undefined,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 20),
    });
    res.status(200).json({
      success: true,
      data: { complaints: result.complaints },
      meta: result.meta,
    });
  },

  async getById(req: Request, res: Response): Promise<void> {
    const complaint = await complaintService.getComplaintById(req.auth!, String(req.params.id));
    res.status(200).json({ success: true, data: { complaint } });
  },

  async getHistory(req: Request, res: Response): Promise<void> {
    const history = await complaintService.getComplaintHistory(req.auth!, String(req.params.id));
    res.status(200).json({ success: true, data: { history } });
  },

  async remove(req: Request, res: Response): Promise<void> {
    const data = await complaintService.withdrawCitizenComplaint(
      req.auth!,
      String(req.params.id),
      req.requestId
    );
    res.status(200).json({ success: true, data });
  },

  async submitFeedback(req: Request, res: Response): Promise<void> {
    const feedback = await complaintService.submitFeedback(
      req.auth!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    res.status(201).json({ success: true, data: { feedback } });
  },
};
