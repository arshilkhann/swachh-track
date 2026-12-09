import { NotificationCategory, NotificationSeverity, UserRole } from '@prisma/client';
import { runWithTenant } from '../config/database';
import { logger } from '../config/logger';
import { formatIstTimeOnly } from '../constants';
import { notificationRepository } from '../repositories/notification.repository';
import { NotFoundError } from '../utils/errors';

export const notificationService = {
  /**
   * Best-effort notification emitter so external/notification errors
   * never roll back a valid complaint or operational transaction.
   */
  async emitSafe(params: {
    tenantId: string;
    recipientRole: UserRole;
    recipientUserId?: string | null;
    title: string;
    message: string;
    severity: NotificationSeverity;
    category: NotificationCategory;
    actionRoute?: string;
    actionLabel?: string;
    relatedEntityId?: string;
  }): Promise<void> {
    try {
      await runWithTenant(params.tenantId, (tx) => notificationRepository.create(tx, params));
    } catch (err) {
      logger.warn('notification_emit_failed', {
        tenantId: params.tenantId,
        category: params.category,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  async listForUser(tenantId: string, userId: string, role: UserRole) {
    const items = await runWithTenant(tenantId, (tx) =>
      notificationRepository.findForUser(tx, tenantId, userId, role)
    );
    return items.map((n) => ({
      id: n.id,
      recipientRole: n.recipientRole,
      recipientUserId: n.recipientUserId ?? undefined,
      title: n.title,
      message: n.message,
      severity: n.severity,
      category: n.category,
      timestampIst: formatIstTimeOnly(n.createdAt),
      createdAt: n.createdAt.toISOString(),
      read: n.read,
      actionRoute: n.actionRoute ?? undefined,
      actionLabel: n.actionLabel ?? undefined,
      relatedEntityId: n.relatedEntityId ?? undefined,
    }));
  },

  async markRead(tenantId: string, notificationId: string, userId: string, role: UserRole) {
    const count = await runWithTenant(tenantId, (tx) =>
      notificationRepository.markRead(tx, tenantId, notificationId, userId, role)
    );
    if (count === 0) {
      throw new NotFoundError('Notification not found');
    }
  },

  async markAllRead(tenantId: string, userId: string, role: UserRole) {
    await runWithTenant(tenantId, (tx) =>
      notificationRepository.markAllRead(tx, tenantId, userId, role)
    );
  },

  async clearAll(tenantId: string, userId: string, role: UserRole) {
    await runWithTenant(tenantId, (tx) =>
      notificationRepository.clearForUser(tx, tenantId, userId, role)
    );
  },
};
