import { Router } from 'express';
import { eventController } from '../controllers/event.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/pagination';
import {
  approveEventSchema,
  createEventSchema,
  declineEventSchema,
} from '../validators/event.validator';
import { idParamsSchema } from '../validators/masterData.validator';

export const eventRoutes = Router();

eventRoutes.use(authenticate);

eventRoutes.get('/', asyncHandler(eventController.list));

eventRoutes.post(
  '/',
  requireRole('CITIZEN'),
  validate({ body: createEventSchema }),
  asyncHandler(eventController.create)
);

eventRoutes.post(
  '/:id/approve',
  requireRole('SUPERVISOR', 'ADMIN'),
  validate({ params: idParamsSchema, body: approveEventSchema }),
  asyncHandler(eventController.approve)
);

eventRoutes.post(
  '/:id/decline',
  requireRole('SUPERVISOR', 'ADMIN'),
  validate({ params: idParamsSchema, body: declineEventSchema }),
  asyncHandler(eventController.decline)
);

eventRoutes.post(
  '/:id/complete',
  requireRole('DRIVER', 'SUPERVISOR', 'ADMIN'),
  validate({ params: idParamsSchema }),
  asyncHandler(eventController.complete)
);
