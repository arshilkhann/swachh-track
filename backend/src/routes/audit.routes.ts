import { Router } from 'express';
import { auditController } from '../controllers/audit.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/pagination';
import { auditQuerySchema } from '../validators/reports.validator';

export const auditRoutes = Router();

auditRoutes.use(authenticate, requireRole('ADMIN'));

auditRoutes.get(
  '/',
  validate({ query: auditQuerySchema }),
  asyncHandler(auditController.search)
);
