import { AuditLog, Prisma } from '@prisma/client';
import { DbClient } from '../config/database';

export const auditRepository = {
  async append(
    db: DbClient,
    data: {
      tenantId: string;
      actorId?: string | null;
      actorLabel: string;
      action: string;
      targetEntity: string;
      summary: string;
      tone?: string;
      reason?: string | null;
      requestId?: string | null;
      metadata?: Prisma.InputJsonValue;
    }
  ): Promise<AuditLog> {
    return db.auditLog.create({ data });
  },

  async search(
    db: DbClient,
    tenantId: string,
    params: {
      action?: string;
      actor?: string;
      target?: string;
      search?: string;
      skip: number;
      take: number;
    }
  ): Promise<{ logs: AuditLog[]; total: number }> {
    const where: Prisma.AuditLogWhereInput = {
      tenantId,
      ...(params.action ? { action: params.action } : {}),
      ...(params.actor
        ? { actorLabel: { contains: params.actor, mode: 'insensitive' } }
        : {}),
      ...(params.target
        ? { targetEntity: { contains: params.target, mode: 'insensitive' } }
        : {}),
      ...(params.search
        ? {
            OR: [
              { actorLabel: { contains: params.search, mode: 'insensitive' } },
              { action: { contains: params.search, mode: 'insensitive' } },
              { targetEntity: { contains: params.search, mode: 'insensitive' } },
              { summary: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [logs, total] = await Promise.all([
      db.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: params.skip,
        take: params.take,
      }),
      db.auditLog.count({ where }),
    ]);

    return { logs, total };
  },
};
