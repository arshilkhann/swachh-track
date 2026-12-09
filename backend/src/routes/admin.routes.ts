import { Router } from 'express';
import { masterDataController } from '../controllers/masterData.controller';
import { userController } from '../controllers/user.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/pagination';
import {
  createCategorySchema,
  createScheduleSchema,
  createVehicleSchema,
  createWardSchema,
  idParamsSchema,
  updateCategorySchema,
  updateScheduleStatusSchema,
  updateVehicleStatusSchema,
  updateWardSchema,
} from '../validators/masterData.validator';
import {
  createStaffUserSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  userIdParamsSchema,
} from '../validators/user.validator';

export const adminRoutes = Router();

adminRoutes.use(authenticate);

// Supervisors can read active drivers for assignment selection; Admin manages all users
adminRoutes.get(
  '/users',
  requireRole('ADMIN', 'SUPERVISOR'),
  asyncHandler(userController.listAdminUsers)
);

adminRoutes.post(
  '/users',
  requireRole('ADMIN'),
  validate({ body: createStaffUserSchema }),
  asyncHandler(userController.createStaffUser)
);

adminRoutes.patch(
  '/users/:id/role',
  requireRole('ADMIN'),
  validate({ params: userIdParamsSchema, body: updateUserRoleSchema }),
  asyncHandler(userController.updateUserRole)
);

adminRoutes.patch(
  '/users/:id/status',
  requireRole('ADMIN'),
  validate({ params: userIdParamsSchema, body: updateUserStatusSchema }),
  asyncHandler(userController.updateUserStatus)
);

adminRoutes.post(
  '/wards',
  requireRole('ADMIN'),
  validate({ body: createWardSchema }),
  asyncHandler(masterDataController.createWard)
);

adminRoutes.patch(
  '/wards/:id',
  requireRole('ADMIN'),
  validate({ params: idParamsSchema, body: updateWardSchema }),
  asyncHandler(masterDataController.updateWard)
);

adminRoutes.post(
  '/categories',
  requireRole('ADMIN'),
  validate({ body: createCategorySchema }),
  asyncHandler(masterDataController.createCategory)
);

adminRoutes.patch(
  '/categories/:id',
  requireRole('ADMIN'),
  validate({ params: idParamsSchema, body: updateCategorySchema }),
  asyncHandler(masterDataController.updateCategory)
);

adminRoutes.post(
  '/vehicles',
  requireRole('ADMIN'),
  validate({ body: createVehicleSchema }),
  asyncHandler(masterDataController.createVehicle)
);

adminRoutes.patch(
  '/vehicles/:id/status',
  requireRole('ADMIN'),
  validate({ params: idParamsSchema, body: updateVehicleStatusSchema }),
  asyncHandler(masterDataController.updateVehicleStatus)
);

adminRoutes.post(
  '/schedules',
  requireRole('ADMIN'),
  validate({ body: createScheduleSchema }),
  asyncHandler(masterDataController.createSchedule)
);

adminRoutes.patch(
  '/schedules/:id/status',
  requireRole('ADMIN'),
  validate({ params: idParamsSchema, body: updateScheduleStatusSchema }),
  asyncHandler(masterDataController.updateScheduleStatus)
);
