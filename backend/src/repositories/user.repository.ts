import { Prisma, RecordStatus, User, UserRole } from '@prisma/client';
import { DbClient } from '../config/database';

export type PublicUser = Omit<User, 'passwordHash'>;

export const userSelectPublic = {
  id: true,
  tenantId: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  scope: true,
  driverCode: true,
  vehicleNumber: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export const userRepository = {
  async findById(db: DbClient, tenantId: string, userId: string): Promise<PublicUser | null> {
    return db.user.findFirst({
      where: { id: userId, tenantId },
      select: userSelectPublic,
    });
  },

  async findByEmailWithHash(db: DbClient, tenantId: string, email: string): Promise<User | null> {
    return db.user.findFirst({
      where: { tenantId, email: email.toLowerCase() },
    });
  },

  async findAll(
    db: DbClient,
    tenantId: string,
    filter?: { role?: UserRole; status?: RecordStatus }
  ): Promise<PublicUser[]> {
    return db.user.findMany({
      where: {
        tenantId,
        ...(filter?.role ? { role: filter.role } : {}),
        ...(filter?.status ? { status: filter.status } : {}),
      },
      select: userSelectPublic,
      orderBy: { createdAt: 'asc' },
    });
  },

  async create(
    db: DbClient,
    data: {
      tenantId: string;
      name: string;
      email: string;
      phone?: string | null;
      passwordHash: string;
      role: UserRole;
      scope: string;
      driverCode?: string | null;
      vehicleNumber?: string | null;
      status?: RecordStatus;
    }
  ): Promise<PublicUser> {
    return db.user.create({
      data,
      select: userSelectPublic,
    });
  },

  async updateProfile(
    db: DbClient,
    tenantId: string,
    userId: string,
    data: {
      name?: string;
      phone?: string | null;
      scope?: string;
      passwordHash?: string;
    }
  ): Promise<PublicUser> {
    const existing = await db.user.findFirst({ where: { id: userId, tenantId } });
    if (!existing) {
      throw new Error('User not found in tenant');
    }
    return db.user.update({
      where: { id: existing.id },
      data,
      select: userSelectPublic,
    });
  },

  async updateRole(
    db: DbClient,
    tenantId: string,
    userId: string,
    data: { role: UserRole; scope: string; vehicleNumber?: string | null }
  ): Promise<PublicUser> {
    const existing = await db.user.findFirst({ where: { id: userId, tenantId } });
    if (!existing) {
      throw new Error('User not found in tenant');
    }
    return db.user.update({
      where: { id: existing.id },
      data,
      select: userSelectPublic,
    });
  },

  async updateStatus(
    db: DbClient,
    tenantId: string,
    userId: string,
    status: RecordStatus
  ): Promise<PublicUser> {
    const existing = await db.user.findFirst({ where: { id: userId, tenantId } });
    if (!existing) {
      throw new Error('User not found in tenant');
    }
    return db.user.update({
      where: { id: existing.id },
      data: { status },
      select: userSelectPublic,
    });
  },
};
