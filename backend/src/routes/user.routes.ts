import { Router } from 'express';
import { userController } from '../controllers/user.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/pagination';
import { updateMyProfileSchema } from '../validators/user.validator';

export const userRoutes = Router();

userRoutes.use(authenticate);

userRoutes.get('/me', asyncHandler(userController.getMe));
userRoutes.patch(
  '/me',
  validate({ body: updateMyProfileSchema }),
  asyncHandler(userController.updateMe)
);
