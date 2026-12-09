import { Router } from 'express';
import { routeController } from '../controllers/route.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/pagination';
import { idParamsSchema } from '../validators/masterData.validator';
import { pinStopSchema, updateGpsSchema } from '../validators/route.validator';

export const routeRoutes = Router();

routeRoutes.use(authenticate);

routeRoutes.get('/', asyncHandler(routeController.list));

routeRoutes.post(
  '/:id/pin',
  validate({ params: idParamsSchema, body: pinStopSchema }),
  asyncHandler(routeController.pinStop)
);

routeRoutes.post(
  '/:id/gps',
  requireRole('DRIVER', 'SUPERVISOR', 'ADMIN'),
  validate({ params: idParamsSchema, body: updateGpsSchema }),
  asyncHandler(routeController.updateGps)
);
