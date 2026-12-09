import { Request, Response } from 'express';
import { notificationService } from '../services/notification.service';

export const notificationController = {
  async list(req: Request, res: Response): Promise<void> {
    const notifications = await notificationService.listForUser(
      req.auth!.tenantId,
      req.auth!.userId,
      req.auth!.role
    );
    res.status(200).json({ success: true, data: { notifications } });
  },

  async markRead(req: Request, res: Response): Promise<void> {
    await notificationService.markRead(
      req.auth!.tenantId,
      String(req.params.id),
      req.auth!.userId,
      req.auth!.role
    );
    res.status(200).json({ success: true, data: { read: true } });
  },

  async markAllRead(req: Request, res: Response): Promise<void> {
    await notificationService.markAllRead(
      req.auth!.tenantId,
      req.auth!.userId,
      req.auth!.role
    );
    res.status(200).json({ success: true, data: { readAll: true } });
  },

  async clearAll(req: Request, res: Response): Promise<void> {
    await notificationService.clearAll(
      req.auth!.tenantId,
      req.auth!.userId,
      req.auth!.role
    );
    res.status(200).json({ success: true, data: { cleared: true } });
  },
};
