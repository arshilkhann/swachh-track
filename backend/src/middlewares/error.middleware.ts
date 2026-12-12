import { Prisma } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { AppError, FieldErrorItem } from '../utils/errors';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'ROUTE_NOT_FOUND',
    requestId: req.requestId,
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId;

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      requestId,
      ...(err.errors ? { errors: err.errors } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    const errors: FieldErrorItem[] = err.errors.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      requestId,
      errors,
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    const code = err.code === 'LIMIT_FILE_SIZE' ? 'PAYLOAD_TOO_LARGE' : 'UPLOAD_ERROR';
    res.status(status).json({
      success: false,
      message:
        err.code === 'LIMIT_FILE_SIZE'
          ? `File exceeds maximum allowed size of ${Math.round(env.MAX_UPLOAD_BYTES / (1024 * 1024))} MB`
          : err.message,
      code,
      requestId,
    });
    return;
  }

  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    (err instanceof Prisma.PrismaClientKnownRequestError &&
      ['P1000', 'P1001', 'P1002', 'P1017', 'P2024'].includes(err.code))
  ) {
    logger.error('database_unavailable', { requestId, code: 'DATABASE_UNAVAILABLE' });
    res.status(503).json({
      success: false,
      message: 'The database is temporarily unavailable. Please try again.',
      code: 'DATABASE_UNAVAILABLE',
      requestId,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        success: false,
        message: 'A conflicting record already exists',
        code: 'CONFLICT',
        requestId,
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        success: false,
        message: 'Requested record was not found',
        code: 'NOT_FOUND',
        requestId,
      });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({
        success: false,
        message: 'Referenced record is invalid',
        code: 'INVALID_REFERENCE',
        requestId,
      });
      return;
    }
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      success: false,
      message: 'Malformed JSON request body',
      code: 'INVALID_JSON',
      requestId,
    });
    return;
  }

  logger.error('unhandled_error', {
    requestId,
    method: req.method,
    path: req.originalUrl,
    error: err instanceof Error ? err.message : String(err),
    stack: env.NODE_ENV === 'development' && err instanceof Error ? err.stack : undefined,
  });

  res.status(500).json({
    success: false,
    message: 'An unexpected internal error occurred. Please retry or contact support.',
    code: 'INTERNAL_ERROR',
    requestId,
  });
}
