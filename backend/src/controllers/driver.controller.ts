import { Request, Response } from 'express';
import { driverService } from '../services/driver.service';

export const driverController = {
  async listTasks(req: Request, res: Response): Promise<void> {
    const tasks = await driverService.listMyTasks(req.auth!);
    res.status(200).json({ success: true, data: { tasks } });
  },

  async startTask(req: Request, res: Response): Promise<void> {
    const complaint = await driverService.startTask(req.auth!, String(req.params.id), req.body, req.requestId);
    res.status(200).json({ success: true, data: { complaint } });
  },

  async submitEvidence(req: Request, res: Response): Promise<void> {
    const complaint = await driverService.submitCompletionEvidence(
      req.auth!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    res.status(200).json({ success: true, data: { complaint } });
  },

  async reportBlocker(req: Request, res: Response): Promise<void> {
    const complaint = await driverService.reportBlocker(
      req.auth!,
      String(req.params.id),
      req.body.reason,
      req.requestId
    );
    res.status(200).json({ success: true, data: { complaint } });
  },
};
