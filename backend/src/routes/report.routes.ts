import { Router } from 'express';
import { reportController } from '../controllers/report.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/pagination';
import { reportQuerySchema } from '../validators/reports.validator';

export const reportRoutes = Router();

reportRoutes.use(authenticate, requireRole('SUPERVISOR', 'ADMIN'));

reportRoutes.get(
  '/summary',
  validate({ query: reportQuerySchema }),
  asyncHandler(reportController.summary)
);

reportRoutes.get(
  '/export',
  validate({ query: reportQuerySchema }),
  asyncHandler(reportController.exportCsv)
);
