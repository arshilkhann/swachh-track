import { RecordStatus, UserRole } from '@prisma/client';
import { Request, Response } from 'express';
import { userService } from '../services/user.service';

export const userController = {
  async getMe(req: Request, res: Response): Promise<void> {
    const user = await userService.getMe(req.auth!.tenantId, req.auth!.userId);
    res.status(200).json({ success: true, data: { user } });
  },

  async updateMe(req: Request, res: Response): Promise<void> {
    const user = await userService.updateMyProfile(req.auth!, req.body, req.requestId);
    res.status(200).json({ success: true, data: { user } });
  },

  async listAdminUsers(req: Request, res: Response): Promise<void> {
    const role = typeof req.query.role === 'string' ? (req.query.role as UserRole) : undefined;
    const status =
      typeof req.query.status === 'string' ? (req.query.status as RecordStatus) : undefined;

    // Supervisors may read active drivers for assignment dropdowns
    if (req.auth!.role === 'SUPERVISOR') {
      const users = await userService.listUsers(req.auth!.tenantId, {
        role: 'DRIVER',
        status: status ?? 'ACTIVE',
      });
      res.status(200).json({ success: true, data: { users } });
      return;
    }

    const users = await userService.listUsers(req.auth!.tenantId, { role, status });
    res.status(200).json({ success: true, data: { users } });
  },

  async createStaffUser(req: Request, res: Response): Promise<void> {
    const user = await userService.createStaffUser(req.auth!, req.body, req.requestId);
    res.status(201).json({ success: true, data: { user } });
  },

  async updateUserRole(req: Request, res: Response): Promise<void> {
    const user = await userService.updateUserRole(
      req.auth!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    res.status(200).json({ success: true, data: { user } });
  },

  async updateUserStatus(req: Request, res: Response): Promise<void> {
    const user = await userService.updateUserStatus(
      req.auth!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    res.status(200).json({ success: true, data: { user } });
  },
};
