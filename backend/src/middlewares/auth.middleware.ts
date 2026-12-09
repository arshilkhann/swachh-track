import { UserRole } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { runWithTenant } from '../config/database';
import { userRepository } from '../repositories/user.repository';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';
import { verifyAccessToken } from '../utils/jwt';

export interface AuthContext {
  userId: string;
  tenantId: string;
  role: UserRole;
  name: string;
  email: string;
  scope: string;
  driverCode?: string | null;
  vehicleNumber?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid authorization token');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedError('Missing authorization token');
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      throw new UnauthorizedError('Invalid or expired access token');
    }

    // Always resolve current role and active status from PostgreSQL inside tenant context
    const user = await runWithTenant(decoded.tenantId, (tx) =>
      userRepository.findById(tx, decoded.tenantId, decoded.sub)
    );

    if (!user) {
      throw new UnauthorizedError('Invalid authentication session');
    }

    if (user.status !== 'ACTIVE') {
      throw new ForbiddenError(
        'Your account is currently inactive. Contact Municipal Admin.',
        'ACCOUNT_INACTIVE'
      );
    }

    req.auth = {
      userId: user.id,
      tenantId: user.tenantId,
      role: user.role,
      name: user.name,
      email: user.email,
      scope: user.scope,
      driverCode: user.driverCode,
      vehicleNumber: user.vehicleNumber,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(new ForbiddenError('You are not authorized to access this resource'));
      return;
    }
    next();
  };
}
