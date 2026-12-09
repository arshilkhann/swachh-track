import { Request, Response } from 'express';
import { authService } from '../services/auth.service';

export const authController = {
  async register(req: Request, res: Response): Promise<void> {
    const data = await authService.registerCitizen(req.body, {
      requestId: req.requestId,
      userAgent: req.header('user-agent'),
      ipAddress: req.ip,
    });
    res.status(201).json({ success: true, data });
  },

  async login(req: Request, res: Response): Promise<void> {
    const data = await authService.login(req.body, {
      requestId: req.requestId,
      userAgent: req.header('user-agent'),
      ipAddress: req.ip,
    });
    res.status(200).json({ success: true, data });
  },

  async refresh(req: Request, res: Response): Promise<void> {
    const data = await authService.refresh(req.body.refreshToken, {
      userAgent: req.header('user-agent'),
      ipAddress: req.ip,
    });
    res.status(200).json({ success: true, data });
  },

  async logout(req: Request, res: Response): Promise<void> {
    await authService.logout({
      tenantId: req.auth?.tenantId,
      userId: req.auth?.userId,
      refreshToken: req.body?.refreshToken,
    });
    res.status(200).json({ success: true, data: { message: 'Logged out' } });
  },
};
