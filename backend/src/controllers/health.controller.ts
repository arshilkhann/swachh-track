import { Request, Response } from 'express';
import { healthService } from '../services/health.service';

export const healthController = {
  async getHealth(_req: Request, res: Response): Promise<void> {
    const data = await healthService.getStatus();
    const statusCode = data.database === 'connected' ? 200 : 503;
    res.status(statusCode).json({
      success: data.database === 'connected',
      data,
    });
  },
};
