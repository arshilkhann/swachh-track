import {
  Notification,
  NotificationCategory,
  NotificationSeverity,
  UserRole,
} from '@prisma/client';
import { DbClient } from '../config/database';

export const notificationRepository = {
  async create(
    db: DbClient,
    data: {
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
    }
  ): Promise<Notification> {
    return db.notification.create({ data });
  },

  async findForUser(
    db: DbClient,
    tenantId: string,
    userId: string,
    role: UserRole
  ): Promise<Notification[]> {
    return db.notification.findMany({
      where: {
        tenantId,
        recipientRole: role,
        OR: [{ recipientUserId: null }, { recipientUserId: userId }],
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
  },

  async markRead(
    db: DbClient,
    tenantId: string,
    notificationId: string,
    userId: string,
    role: UserRole
  ): Promise<number> {
    const res = await db.notification.updateMany({
      where: {
        id: notificationId,
        tenantId,
        recipientRole: role,
        OR: [{ recipientUserId: null }, { recipientUserId: userId }],
      },
      data: { read: true },
    });
    return res.count;
  },

  async markAllRead(
    db: DbClient,
    tenantId: string,
    userId: string,
    role: UserRole
  ): Promise<void> {
    await db.notification.updateMany({
      where: {
        tenantId,
        recipientRole: role,
        read: false,
        OR: [{ recipientUserId: null }, { recipientUserId: userId }],
      },
      data: { read: true },
    });
  },

  async clearForUser(
    db: DbClient,
    tenantId: string,
    userId: string,
    role: UserRole
  ): Promise<void> {
    await db.notification.deleteMany({
      where: {
        tenantId,
        recipientRole: role,
        OR: [{ recipientUserId: null }, { recipientUserId: userId }],
      },
    });
  },
};
