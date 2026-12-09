import { Request, Response } from 'express';
import { eventService } from '../services/event.service';

export const eventController = {
  async list(req: Request, res: Response): Promise<void> {
    const events = await eventService.list(req.auth!);
    res.status(200).json({ success: true, data: { events } });
  },

  async create(req: Request, res: Response): Promise<void> {
    const event = await eventService.create(req.auth!, req.body, req.requestId);
    res.status(201).json({ success: true, data: { event } });
  },

  async approve(req: Request, res: Response): Promise<void> {
    const event = await eventService.approve(req.auth!, String(req.params.id), req.body, req.requestId);
    res.status(200).json({ success: true, data: { event } });
  },

  async decline(req: Request, res: Response): Promise<void> {
    const event = await eventService.decline(
      req.auth!,
      String(req.params.id),
      req.body.reason,
      req.requestId
    );
    res.status(200).json({ success: true, data: { event } });
  },

  async complete(req: Request, res: Response): Promise<void> {
    const event = await eventService.complete(req.auth!, String(req.params.id), req.requestId);
    res.status(200).json({ success: true, data: { event } });
  },
};
