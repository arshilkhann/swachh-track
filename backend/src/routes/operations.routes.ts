import { Router } from 'express';
import { operationsController } from '../controllers/operations.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/pagination';
import { complaintIdParamsSchema } from '../validators/complaint.validator';
import {
  assignComplaintSchema,
  queueQuerySchema,
  reasonRequiredSchema,
  reviewComplaintSchema,
  taskTagSchema,
  verifyComplaintSchema,
} from '../validators/operations.validator';

export const operationsRoutes = Router();

operationsRoutes.use(authenticate, requireRole('SUPERVISOR', 'ADMIN'));

operationsRoutes.post(
  '/complaints/:id/check-in-tag',
  validate({ params: complaintIdParamsSchema, body: taskTagSchema }),
  asyncHandler(operationsController.createCheckInTag)
);

operationsRoutes.get(
  '/queue',
  validate({ query: queueQuerySchema }),
  asyncHandler(operationsController.getQueue)
);

operationsRoutes.patch(
  '/complaints/:id/review',
  validate({ params: complaintIdParamsSchema, body: reviewComplaintSchema }),
  asyncHandler(operationsController.review)
);

operationsRoutes.post(
  '/complaints/:id/assign',
  validate({ params: complaintIdParamsSchema, body: assignComplaintSchema }),
  asyncHandler(operationsController.assign)
);

operationsRoutes.post(
  '/complaints/:id/reject',
  validate({ params: complaintIdParamsSchema, body: reasonRequiredSchema }),
  asyncHandler(operationsController.reject)
);

operationsRoutes.post(
  '/complaints/:id/verify',
  validate({ params: complaintIdParamsSchema, body: verifyComplaintSchema }),
  asyncHandler(operationsController.verify)
);

operationsRoutes.post(
  '/complaints/:id/return',
  validate({ params: complaintIdParamsSchema, body: reasonRequiredSchema }),
  asyncHandler(operationsController.returnWork)
);
