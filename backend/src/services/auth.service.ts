import { runWithTenant, type DbClient } from '../config/database';
import { env } from '../config/env';
import { maskMobileNumber } from '../constants';
import { auditRepository } from '../repositories/audit.repository';
import { sessionRepository } from '../repositories/session.repository';
import { tenantRepository } from '../repositories/tenant.repository';
import { PublicUser, userRepository } from '../repositories/user.repository';
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from '../utils/errors';
import { generateRefreshToken, hashRefreshToken, signAccessToken } from '../utils/jwt';
import { hashPassword, verifyPassword } from '../utils/password';

export interface AuthTokensResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

async function issueSessionTokens(params: {
  tenantId: string;
  user: PublicUser;
  userAgent?: string;
  ipAddress?: string;
}, transaction?: DbClient): Promise<AuthTokensResult> {
  const accessToken = signAccessToken({
    userId: params.user.id,
    tenantId: params.tenantId,
  });
  const refreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date(
    Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000
  );

  const createSession = (tx: DbClient) =>
    sessionRepository.create(tx, {
      tenantId: params.tenantId,
      userId: params.user.id,
      tokenHash,
      expiresAt,
      userAgent: params.userAgent,
      ipAddress: params.ipAddress,
    });
  if (transaction) await createSession(transaction);
  else await runWithTenant(params.tenantId, createSession);

  return { accessToken, refreshToken, user: params.user };
}

export const authService = {
  async registerCitizen(
    input: {
      name: string;
      email: string;
      phone: string;
      password: string;
      scope?: string;
      tenantSlug?: string;
    },
    meta: { requestId?: string; userAgent?: string; ipAddress?: string }
  ): Promise<AuthTokensResult> {
    const tenant = await tenantRepository.findActiveBySlug(input.tenantSlug);
    if (!tenant) {
      throw new NotFoundError('Municipality tenant not found or inactive');
    }

    const passwordHash = await hashPassword(input.password);

    return runWithTenant(tenant.id, async (tx) => {
      const existing = await userRepository.findByEmailWithHash(tx, tenant.id, input.email);
      if (existing) {
        // Non-enumerating duplicate identity rejection per PRD §10
        throw new ConflictError('Unable to complete registration with the provided credentials');
      }

      // Public registration ALWAYS enforces CITIZEN role (BR-001)
      const user = await userRepository.create(tx, {
        tenantId: tenant.id,
        name: input.name,
        email: input.email.toLowerCase(),
        phone: input.phone,
        passwordHash,
        role: 'CITIZEN',
        scope: input.scope || 'Nashik Municipal Corporation',
        status: 'ACTIVE',
      });

      await auditRepository.append(tx, {
        tenantId: tenant.id,
        actorId: user.id,
        actorLabel: `${user.name} (CITIZEN)`,
        action: 'CITIZEN_REGISTERED',
        targetEntity: user.email,
        summary: `New citizen account created via self-registration (${maskMobileNumber(user.phone)}).`,
        requestId: meta.requestId,
      });

      return issueSessionTokens({ tenantId: tenant.id, user, userAgent: meta.userAgent, ipAddress: meta.ipAddress }, tx);
    });
  },

  async login(
    input: { email: string; password: string; tenantSlug?: string },
    meta: { requestId?: string; userAgent?: string; ipAddress?: string }
  ): Promise<AuthTokensResult> {
    const tenant = await tenantRepository.findActiveBySlug(input.tenantSlug);
    if (!tenant) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const userWithHash = await runWithTenant(tenant.id, (tx) =>
      userRepository.findByEmailWithHash(tx, tenant.id, input.email)
    );

    if (!userWithHash) {
      await runWithTenant(tenant.id, (tx) =>
        auditRepository.append(tx, {
          tenantId: tenant.id,
          actorLabel: input.email,
          action: 'LOGIN_FAILED',
          targetEntity: input.email,
          summary: 'Failed login attempt (unknown identity).',
          tone: 'warning',
          requestId: meta.requestId,
        })
      );
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await verifyPassword(input.password, userWithHash.passwordHash);
    if (!valid) {
      await runWithTenant(tenant.id, (tx) =>
        auditRepository.append(tx, {
          tenantId: tenant.id,
          actorId: userWithHash.id,
          actorLabel: `${userWithHash.name} (${userWithHash.role})`,
          action: 'LOGIN_FAILED',
          targetEntity: userWithHash.email,
          summary: 'Failed login attempt (invalid credentials).',
          tone: 'warning',
          requestId: meta.requestId,
        })
      );
      throw new UnauthorizedError('Invalid email or password');
    }

    if (userWithHash.status !== 'ACTIVE') {
      throw new ForbiddenError(
        'This account is currently inactive. Contact Municipal Admin.',
        'ACCOUNT_INACTIVE'
      );
    }

    await runWithTenant(tenant.id, (tx) =>
      auditRepository.append(tx, {
        tenantId: tenant.id,
        actorId: userWithHash.id,
        actorLabel: `${userWithHash.name} (${userWithHash.role})`,
        action: 'LOGIN_SUCCEEDED',
        targetEntity: userWithHash.email,
        summary: `Authenticated session started for ${userWithHash.role}.`,
        requestId: meta.requestId,
      })
    );

    const { passwordHash: _omit, ...publicUser } = userWithHash;
    return issueSessionTokens({
      tenantId: tenant.id,
      user: publicUser,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });
  },

  async refresh(
    rawRefreshToken: string,
    meta: { userAgent?: string; ipAddress?: string }
  ): Promise<AuthTokensResult> {
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const existingSession = await sessionRepository.findByTokenHash(tokenHash);
    if (!existingSession) {
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }

    if (existingSession.revokedAt) {
      // Token reuse detected — revoke all sessions for this user
      await runWithTenant(existingSession.tenantId, (tx) =>
        sessionRepository.revokeAllForUser(tx, existingSession.tenantId, existingSession.userId)
      );
      throw new UnauthorizedError('Refresh token has been revoked', 'INVALID_REFRESH_TOKEN');
    }

    if (existingSession.expiresAt.getTime() <= Date.now()) {
      await runWithTenant(existingSession.tenantId, (tx) =>
        sessionRepository.revokeById(tx, existingSession.tenantId, existingSession.id)
      );
      throw new UnauthorizedError('Refresh token expired', 'INVALID_REFRESH_TOKEN');
    }

    const user = await runWithTenant(existingSession.tenantId, async (tx) => {
      await sessionRepository.revokeById(tx, existingSession.tenantId, existingSession.id);
      return userRepository.findById(tx, existingSession.tenantId, existingSession.userId);
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new ForbiddenError('Account is inactive or unavailable', 'ACCOUNT_INACTIVE');
    }

    return issueSessionTokens({
      tenantId: existingSession.tenantId,
      user,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });
  },

  async logout(params: { tenantId?: string; userId?: string; refreshToken?: string }) {
    if (params.refreshToken) {
      const tokenHash = hashRefreshToken(params.refreshToken);
      const session = await sessionRepository.findByTokenHash(tokenHash);
      if (session) {
        await runWithTenant(session.tenantId, (tx) =>
          sessionRepository.revokeById(tx, session.tenantId, session.id)
        );
      }
      return;
    }

    if (params.tenantId && params.userId) {
      await runWithTenant(params.tenantId, (tx) =>
        sessionRepository.revokeAllForUser(tx, params.tenantId!, params.userId!)
      );
    }
  },
};
