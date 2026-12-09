import { Router } from 'express';
import { masterDataController } from '../controllers/masterData.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { asyncHandler } from '../utils/pagination';

export const masterDataRoutes = Router();

masterDataRoutes.use(authenticate);

masterDataRoutes.get('/bootstrap', asyncHandler(masterDataController.getBootstrap));
masterDataRoutes.get('/wards', asyncHandler(masterDataController.listWards));
masterDataRoutes.get('/categories', asyncHandler(masterDataController.listCategories));
masterDataRoutes.get('/vehicles', asyncHandler(masterDataController.listVehicles));
masterDataRoutes.get('/schedules', asyncHandler(masterDataController.listSchedules));
