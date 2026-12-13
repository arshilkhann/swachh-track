import { Request, Response } from 'express';
import { masterDataService } from '../services/masterData.service';

export const masterDataController = {
  async getBootstrap(req: Request, res: Response): Promise<void> {
    const activeOnly = req.auth!.role !== 'ADMIN' || req.query.activeOnly === 'true';
    const data = await masterDataService.getBootstrap(req.auth!.tenantId, activeOnly);
    res.status(200).json({ success: true, data });
  },

  async listWards(req: Request, res: Response): Promise<void> {
    const wards = await masterDataService.listWards(
      req.auth!.tenantId,
      req.query.activeOnly === 'true'
    );
    res.status(200).json({ success: true, data: { wards } });
  },

  async createWard(req: Request, res: Response): Promise<void> {
    const ward = await masterDataService.createWard(req.auth!, req.body, req.requestId);
    res.status(201).json({ success: true, data: { ward } });
  },

  async updateWard(req: Request, res: Response): Promise<void> {
    const ward = await masterDataService.updateWard(
      req.auth!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    res.status(200).json({ success: true, data: { ward } });
  },

  async listCategories(req: Request, res: Response): Promise<void> {
    const categories = await masterDataService.listCategories(
      req.auth!.tenantId,
      req.query.activeOnly === 'true'
    );
    res.status(200).json({ success: true, data: { wasteCategories: categories } });
  },

  async createCategory(req: Request, res: Response): Promise<void> {
    const category = await masterDataService.createCategory(req.auth!, req.body, req.requestId);
    res.status(201).json({ success: true, data: { wasteCategory: category } });
  },

  async updateCategory(req: Request, res: Response): Promise<void> {
    const category = await masterDataService.updateCategory(
      req.auth!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    res.status(200).json({ success: true, data: { wasteCategory: category } });
  },

  async listVehicles(req: Request, res: Response): Promise<void> {
    const vehicles = await masterDataService.listVehicles(
      req.auth!.tenantId,
      req.query.activeOnly === 'true'
    );
    res.status(200).json({ success: true, data: { vehicles } });
  },

  async createVehicle(req: Request, res: Response): Promise<void> {
    const vehicle = await masterDataService.createVehicle(req.auth!, req.body, req.requestId);
    res.status(201).json({ success: true, data: { vehicle } });
  },

  async updateVehicleStatus(req: Request, res: Response): Promise<void> {
    const vehicle = await masterDataService.updateVehicleStatus(
      req.auth!,
      String(req.params.id),
      req.body.status,
      req.requestId
    );
    res.status(200).json({ success: true, data: { vehicle } });
  },

  async listSchedules(req: Request, res: Response): Promise<void> {
    const schedules = await masterDataService.listSchedules(
      req.auth!.tenantId,
      req.auth!.role !== 'ADMIN' || req.query.activeOnly === 'true'
    );
    res.status(200).json({ success: true, data: { schedules } });
  },

  async createSchedule(req: Request, res: Response): Promise<void> {
    const schedule = await masterDataService.createSchedule(req.auth!, req.body, req.requestId);
    res.status(201).json({ success: true, data: { schedule } });
  },

  async updateScheduleStatus(req: Request, res: Response): Promise<void> {
    const schedule = await masterDataService.updateScheduleStatus(
      req.auth!,
      String(req.params.id),
      req.body.status,
      req.requestId
    );
    res.status(200).json({ success: true, data: { schedule } });
  },
};
