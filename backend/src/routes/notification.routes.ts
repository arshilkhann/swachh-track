import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/pagination';
import { idParamsSchema } from '../validators/masterData.validator';

export const notificationRoutes = Router();

notificationRoutes.use(authenticate);

notificationRoutes.get('/', asyncHandler(notificationController.list));
notificationRoutes.post('/read-all', asyncHandler(notificationController.markAllRead));
notificationRoutes.patch(
  '/:id/read',
  validate({ params: idParamsSchema }),
  asyncHandler(notificationController.markRead)
);
notificationRoutes.delete('/', asyncHandler(notificationController.clearAll));
