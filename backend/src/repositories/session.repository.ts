import { RefreshSession } from '@prisma/client';
import { DbClient, prisma } from '../config/database';

export const sessionRepository = {
  async create(
    db: DbClient,
    data: {
      tenantId: string;
      userId: string;
      tokenHash: string;
      expiresAt: Date;
      userAgent?: string;
      ipAddress?: string;
    }
  ): Promise<RefreshSession> {
    return db.refreshSession.create({ data });
  },

  async findByTokenHash(tokenHash: string): Promise<RefreshSession | null> {
    return prisma.refreshSession.findUnique({
      where: { tokenHash },
    });
  },

  async revokeById(db: DbClient, tenantId: string, sessionId: string): Promise<void> {
    await db.refreshSession.updateMany({
      where: { id: sessionId, tenantId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async revokeByTokenHash(db: DbClient, tenantId: string, tokenHash: string): Promise<void> {
    await db.refreshSession.updateMany({
      where: { tokenHash, tenantId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async revokeAllForUser(db: DbClient, tenantId: string, userId: string): Promise<void> {
    await db.refreshSession.updateMany({
      where: { userId, tenantId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
};
