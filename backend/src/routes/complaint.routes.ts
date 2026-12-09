import { Router } from 'express';
import { complaintController } from '../controllers/complaint.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/pagination';
import {
  complaintIdParamsSchema,
  createComplaintSchema,
  listComplaintsQuerySchema,
  submitFeedbackSchema,
} from '../validators/complaint.validator';

export const complaintRoutes = Router();

complaintRoutes.use(authenticate);

complaintRoutes.post(
  '/',
  requireRole('CITIZEN'),
  validate({ body: createComplaintSchema }),
  asyncHandler(complaintController.create)
);

complaintRoutes.get(
  '/',
  requireRole('CITIZEN'),
  validate({ query: listComplaintsQuerySchema }),
  asyncHandler(complaintController.list)
);

complaintRoutes.get(
  '/:id',
  validate({ params: complaintIdParamsSchema }),
  asyncHandler(complaintController.getById)
);

complaintRoutes.get(
  '/:id/history',
  validate({ params: complaintIdParamsSchema }),
  asyncHandler(complaintController.getHistory)
);

complaintRoutes.delete(
  '/:id',
  requireRole('CITIZEN'),
  validate({ params: complaintIdParamsSchema }),
  asyncHandler(complaintController.remove)
);

complaintRoutes.post(
  '/:id/feedback',
  requireRole('CITIZEN'),
  validate({ params: complaintIdParamsSchema, body: submitFeedbackSchema }),
  asyncHandler(complaintController.submitFeedback)
);
