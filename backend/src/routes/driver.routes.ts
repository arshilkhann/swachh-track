import { Router } from 'express';
import { driverController } from '../controllers/driver.controller';
import { routeController } from '../controllers/route.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/pagination';
import { complaintIdParamsSchema } from '../validators/complaint.validator';
import { driverEvidenceSchema, reasonRequiredSchema, taskCheckInSchema } from '../validators/operations.validator';

export const driverRoutes = Router();

driverRoutes.use(authenticate, requireRole('DRIVER'));

driverRoutes.get('/tasks', asyncHandler(driverController.listTasks));

driverRoutes.post(
  '/tasks/:id/start',
  validate({ params: complaintIdParamsSchema, body: taskCheckInSchema }),
  asyncHandler(driverController.startTask)
);

driverRoutes.post(
  '/tasks/:id/evidence',
  validate({ params: complaintIdParamsSchema, body: driverEvidenceSchema }),
  asyncHandler(driverController.submitEvidence)
);

driverRoutes.post(
  '/tasks/:id/blocker',
  validate({ params: complaintIdParamsSchema, body: reasonRequiredSchema }),
  asyncHandler(driverController.reportBlocker)
);

driverRoutes.post(
  '/routes/scan-qr',
  validate({ body: taskCheckInSchema }),
  asyncHandler(routeController.scanQr)
);
