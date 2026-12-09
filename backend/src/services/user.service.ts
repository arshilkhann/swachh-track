import { RecordStatus, UserRole } from '@prisma/client';
import { runWithTenant } from '../config/database';
import { maskMobileNumber } from '../constants';
import { AuthContext } from '../middlewares/auth.middleware';
import { auditRepository } from '../repositories/audit.repository';
import { sessionRepository } from '../repositories/session.repository';
import { userRepository } from '../repositories/user.repository';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';
import { hashPassword } from '../utils/password';
import { notificationService } from './notification.service';

export const userService = {
  async getMe(tenantId: string, userId: string) {
    const user = await runWithTenant(tenantId, (tx) =>
      userRepository.findById(tx, tenantId, userId)
    );
    if (!user) throw new NotFoundError('User profile not found');
    return user;
  },

  async updateMyProfile(
    auth: AuthContext,
    input: { name?: string; phone?: string; scope?: string; password?: string },
    requestId?: string
  ) {
    const passwordHash = input.password ? await hashPassword(input.password) : undefined;
    const updated = await runWithTenant(auth.tenantId, async (tx) => {
      const user = await userRepository.updateProfile(tx, auth.tenantId, auth.userId, {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
        ...(input.scope !== undefined ? { scope: input.scope } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${user.name} (${user.role})`,
        action: 'PROFILE_UPDATED',
        targetEntity: user.email,
        summary: `Updated profile details (${user.scope}${user.phone ? `, ${maskMobileNumber(user.phone)}` : ''}).`,
        requestId,
      });

      return user;
    });

    return updated;
  },

  async listUsers(
    tenantId: string,
    filter?: { role?: UserRole; status?: RecordStatus }
  ) {
    return runWithTenant(tenantId, (tx) => userRepository.findAll(tx, tenantId, filter));
  },

  async createStaffUser(
    admin: AuthContext,
    input: {
      name: string;
      email: string;
      phone?: string;
      password?: string;
      role: 'DRIVER' | 'SUPERVISOR' | 'ADMIN';
      scope: string;
      vehicleNumber?: string;
    },
    requestId?: string
  ) {
    const passwordHash = await hashPassword(input.password || 'Swachh@2026');
    const driverCode =
      input.role === 'DRIVER' ? `DRV-${Math.floor(115 + Math.random() * 880)}` : null;
    const resolvedScope = driverCode
      ? `${driverCode} · ${input.vehicleNumber || 'Unassigned'}`
      : input.scope;

    return runWithTenant(admin.tenantId, async (tx) => {
      const existing = await userRepository.findByEmailWithHash(tx, admin.tenantId, input.email);
      if (existing) {
        throw new ConflictError('A user with this email already exists');
      }

      const created = await userRepository.create(tx, {
        tenantId: admin.tenantId,
        name: input.name,
        email: input.email.toLowerCase(),
        phone: input.phone ?? null,
        passwordHash,
        role: input.role,
        scope: resolvedScope,
        driverCode,
        vehicleNumber: input.vehicleNumber ?? null,
        status: 'ACTIVE',
      });

      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: 'USER_PROVISIONED',
        targetEntity: created.driverCode || created.email,
        summary: `Created ${created.role} account for ${created.name} (${created.scope}).`,
        requestId,
      });

      return created;
    });
  },

  async updateUserRole(
    admin: AuthContext,
    targetUserId: string,
    input: {
      role: UserRole;
      scope: string;
      vehicleNumber?: string | null;
      reason?: string;
    },
    requestId?: string
  ) {
    if (targetUserId === admin.userId && input.role !== 'ADMIN') {
      throw new ForbiddenError('Administrators cannot demote their own active account');
    }

    const { updated, previousRole } = await runWithTenant(admin.tenantId, async (tx) => {
      const target = await userRepository.findById(tx, admin.tenantId, targetUserId);
      if (!target) throw new NotFoundError('Target user not found');

      const nextUser = await userRepository.updateRole(tx, admin.tenantId, targetUserId, {
        role: input.role,
        scope: input.scope,
        ...(input.vehicleNumber !== undefined ? { vehicleNumber: input.vehicleNumber } : {}),
      });

      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: 'ROLE_UPDATED',
        targetEntity: target.driverCode || target.email,
        summary: `${target.name} role updated from ${target.role} to ${input.role} (${input.scope}).`,
        reason: input.reason ?? null,
        tone: input.role === 'ADMIN' ? 'warning' : 'default',
        requestId,
      });

      return { updated: nextUser, previousRole: target.role };
    });

    await notificationService.emitSafe({
      tenantId: admin.tenantId,
      recipientRole: 'ADMIN',
      title: `RBAC Role Change: ${updated.name}`,
      message: `Access role changed from ${previousRole} to ${updated.role} (${updated.scope}) by ${admin.name}.`,
      severity: updated.role === 'ADMIN' ? 'critical' : 'warning',
      category: 'SYSTEM_CRITICAL',
      actionRoute: 'admin-audit',
      actionLabel: 'Audit Log',
      relatedEntityId: updated.id,
    });

    return updated;
  },

  async updateUserStatus(
    admin: AuthContext,
    targetUserId: string,
    input: { status: RecordStatus; reason?: string },
    requestId?: string
  ) {
    if (targetUserId === admin.userId && input.status === 'INACTIVE') {
      throw new ForbiddenError('Administrators cannot deactivate their own active account');
    }

    const updated = await runWithTenant(admin.tenantId, async (tx) => {
      const target = await userRepository.findById(tx, admin.tenantId, targetUserId);
      if (!target) throw new NotFoundError('Target user not found');

      const nextUser = await userRepository.updateStatus(
        tx,
        admin.tenantId,
        targetUserId,
        input.status
      );

      if (input.status === 'INACTIVE') {
        await sessionRepository.revokeAllForUser(tx, admin.tenantId, targetUserId);
      }

      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: input.status === 'INACTIVE' ? 'USER_DEACTIVATED' : 'USER_ACTIVATED',
        targetEntity: target.driverCode || target.email,
        summary: `${target.role} ${target.name} set to ${input.status}.`,
        reason: input.reason ?? null,
        tone: input.status === 'INACTIVE' ? 'warning' : 'success',
        requestId,
      });

      return nextUser;
    });

    await notificationService.emitSafe({
      tenantId: admin.tenantId,
      recipientRole: 'ADMIN',
      title:
        input.status === 'INACTIVE'
          ? `Critical Access Revoked: ${updated.name}`
          : `Staff Account Reactivated: ${updated.name}`,
      message:
        input.status === 'INACTIVE'
          ? `${updated.role} (${updated.scope}) marked INACTIVE. Reassign active routes if applicable.`
          : `${updated.role} (${updated.scope}) restored to ACTIVE duty.`,
      severity: input.status === 'INACTIVE' ? 'critical' : 'success',
      category: 'SYSTEM_CRITICAL',
      actionRoute: 'admin-master',
      actionLabel: 'Staff Directory',
      relatedEntityId: updated.id,
    });

    return updated;
  },
};
