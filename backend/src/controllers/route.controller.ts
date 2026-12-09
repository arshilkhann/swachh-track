import { Request, Response } from 'express';
import { routeService } from '../services/route.service';

export const routeController = {
  async list(req: Request, res: Response): Promise<void> {
    const data = await routeService.listRoutes(req.auth!);
    res.status(200).json({ success: true, data });
  },

  async pinStop(req: Request, res: Response): Promise<void> {
    const data = await routeService.pinStop(req.auth!, String(req.params.id), req.body.stopId);
    res.status(200).json({ success: true, data });
  },

  async updateGps(req: Request, res: Response): Promise<void> {
    const route = await routeService.updateLiveGps(
      req.auth!,
      String(req.params.id),
      req.body.lat,
      req.body.lng
    );
    res.status(200).json({ success: true, data: { route } });
  },

  async scanQr(req: Request, res: Response): Promise<void> {
    const data = await routeService.scanStopQr(req.auth!, req.body.qrCode, req.requestId);
    res.status(200).json({ success: true, data });
  },
};
