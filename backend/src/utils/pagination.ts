import { Request, Response, NextFunction, RequestHandler } from 'express';

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function parsePagination(pageRaw?: unknown, limitRaw?: unknown): PaginationParams {
  const pageNum = Number(pageRaw);
  const limitNum = Number(limitRaw);
  const page = Number.isFinite(pageNum) && pageNum >= 1 ? Math.floor(pageNum) : 1;
  const limit =
    Number.isFinite(limitNum) && limitNum >= 1 ? Math.min(100, Math.floor(limitNum)) : 20;
  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

export function buildPaginationMeta(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
