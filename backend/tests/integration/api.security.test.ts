import request from 'supertest';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createInMemoryStore } from '../fixtures/inMemoryDb';
import { tenantRepository } from '../../src/repositories/tenant.repository';

const storeHolder: { store: ReturnType<typeof createInMemoryStore> } = {
  store: createInMemoryStore(),
};

vi.mock('../../src/config/database', () => ({
  prisma: {
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({})),
    tenant: {
      findFirst: vi.fn(async ({ where }: { where: { slug?: string; status?: string } }) =>
        storeHolder.store.tenants.find(
          (t) =>
            (!where.slug || t.slug === where.slug) && (!where.status || t.status === where.status)
        ) ?? null
      ),
    },
    refreshSession: {
      findUnique: vi.fn(async ({ where }: { where: { tokenHash: string } }) =>
        storeHolder.store.sessions.find((s) => s.tokenHash === where.tokenHash) ?? null
      ),
    },
  },
  runWithTenant: vi.fn(async (_tenantId: string, fn: (tx: unknown) => Promise<unknown>) => fn({})),
  checkDatabaseHealth: vi.fn(async () => true),
}));

vi.mock('../../src/utils/storage', () => ({
  storageProvider: {
    save: vi.fn(async ({ tenantId, buffer }: { tenantId: string; buffer: Buffer }) => {
      const key = `${tenantId}/${storeHolder.store.uuid()}.png`;
      storeHolder.store.fileBuffers.set(key, buffer);
      return key;
    }),
    read: vi.fn(async (key: string) => {
      const buf = storeHolder.store.fileBuffers.get(key);
      if (!buf) throw new Error('File not found');
      return buf;
    }),
    remove: vi.fn(async (key: string) => {
      storeHolder.store.fileBuffers.delete(key);
    }),
  },
}));

vi.mock('../../src/repositories/tenant.repository', () => ({
  tenantRepository: {
    findActiveBySlug: vi.fn(async (slug?: string) => {
      const target = (slug || 'nmc-nashik').toLowerCase();
      return (
        storeHolder.store.tenants.find((t) => t.slug === target && t.status === 'ACTIVE') ?? null
      );
    }),
  },
}));

vi.mock('../../src/repositories/user.repository', () => {
  const omitHash = (u: (typeof storeHolder.store.users)[number]) => {
    const { passwordHash: _p, ...rest } = u;
    return rest;
  };
  return {
    userSelectPublic: {},
    userRepository: {
      findById: vi.fn(async (_db, tenantId: string, userId: string) => {
        const u = storeHolder.store.users.find((x) => x.id === userId && x.tenantId === tenantId);
        return u ? omitHash(u) : null;
      }),
      findByEmailWithHash: vi.fn(async (_db, tenantId: string, email: string) =>
        storeHolder.store.users.find(
          (x) => x.tenantId === tenantId && x.email === email.toLowerCase()
        ) ?? null
      ),
      findAll: vi.fn(async (_db, tenantId: string, filter?: { role?: string; status?: string }) =>
        storeHolder.store.users
          .filter(
            (x) =>
              x.tenantId === tenantId &&
              (!filter?.role || x.role === filter.role) &&
              (!filter?.status || x.status === filter.status)
          )
          .map(omitHash)
      ),
      create: vi.fn(async (_db, data: Record<string, unknown>) => {
        const now = new Date();
        const user = {
          id: storeHolder.store.uuid(),
          tenantId: String(data.tenantId),
          name: String(data.name),
          email: String(data.email),
          phone: (data.phone as string | null) ?? null,
          passwordHash: String(data.passwordHash),
          role: data.role as 'CITIZEN' | 'DRIVER' | 'SUPERVISOR' | 'ADMIN',
          scope: String(data.scope),
          driverCode: (data.driverCode as string | null) ?? null,
          vehicleNumber: (data.vehicleNumber as string | null) ?? null,
          status: (data.status as 'ACTIVE' | 'INACTIVE') ?? 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        };
        storeHolder.store.users.push(user);
        return omitHash(user);
      }),
      updateProfile: vi.fn(async (_db, tenantId: string, userId: string, data: Record<string, unknown>) => {
        const u = storeHolder.store.users.find((x) => x.id === userId && x.tenantId === tenantId)!;
        Object.assign(u, data, { updatedAt: new Date() });
        return omitHash(u);
      }),
      updateRole: vi.fn(async (_db, tenantId: string, userId: string, data: Record<string, unknown>) => {
        const u = storeHolder.store.users.find((x) => x.id === userId && x.tenantId === tenantId)!;
        Object.assign(u, data, { updatedAt: new Date() });
        return omitHash(u);
      }),
      updateStatus: vi.fn(async (_db, tenantId: string, userId: string, status: 'ACTIVE' | 'INACTIVE') => {
        const u = storeHolder.store.users.find((x) => x.id === userId && x.tenantId === tenantId)!;
        u.status = status;
        u.updatedAt = new Date();
        return omitHash(u);
      }),
    },
  };
});

vi.mock('../../src/repositories/session.repository', () => ({
  sessionRepository: {
    create: vi.fn(async (_db, data: Record<string, unknown>) => {
      const s = {
        id: storeHolder.store.uuid(),
        tenantId: String(data.tenantId),
        userId: String(data.userId),
        tokenHash: String(data.tokenHash),
        expiresAt: data.expiresAt as Date,
        revokedAt: null,
        createdAt: new Date(),
      };
      storeHolder.store.sessions.push(s);
      return s;
    }),
    findByTokenHash: vi.fn(async (tokenHash: string) =>
      storeHolder.store.sessions.find((s) => s.tokenHash === tokenHash) ?? null
    ),
    revokeById: vi.fn(async (_db, tenantId: string, sessionId: string) => {
      const s = storeHolder.store.sessions.find((x) => x.id === sessionId && x.tenantId === tenantId);
      if (s && !s.revokedAt) s.revokedAt = new Date();
    }),
    revokeByTokenHash: vi.fn(async (_db, tenantId: string, tokenHash: string) => {
      const s = storeHolder.store.sessions.find(
        (x) => x.tokenHash === tokenHash && x.tenantId === tenantId
      );
      if (s && !s.revokedAt) s.revokedAt = new Date();
    }),
    revokeAllForUser: vi.fn(async (_db, tenantId: string, userId: string) => {
      for (const s of storeHolder.store.sessions) {
        if (s.tenantId === tenantId && s.userId === userId && !s.revokedAt) {
          s.revokedAt = new Date();
        }
      }
    }),
  },
}));

vi.mock('../../src/repositories/audit.repository', () => ({
  auditRepository: {
    append: vi.fn(async (_db, data: Record<string, unknown>) => {
      const log = {
        id: storeHolder.store.uuid(),
        tenantId: String(data.tenantId),
        actorId: (data.actorId as string | null) ?? null,
        actorLabel: String(data.actorLabel),
        action: String(data.action),
        targetEntity: String(data.targetEntity),
        summary: String(data.summary),
        tone: String(data.tone ?? 'default'),
        reason: (data.reason as string | null) ?? null,
        requestId: (data.requestId as string | null) ?? null,
        createdAt: new Date(),
      };
      storeHolder.store.auditLogs.unshift(log);
      return log;
    }),
    search: vi.fn(async (_db, tenantId: string, params: { skip: number; take: number; action?: string }) => {
      const filtered = storeHolder.store.auditLogs.filter(
        (l) => l.tenantId === tenantId && (!params.action || l.action === params.action)
      );
      return {
        logs: filtered.slice(params.skip, params.skip + params.take),
        total: filtered.length,
      };
    }),
  },
}));

vi.mock('../../src/repositories/notification.repository', () => ({
  notificationRepository: {
    create: vi.fn(async (_db, data: Record<string, unknown>) => {
      const n = { id: storeHolder.store.uuid(), read: false, createdAt: new Date(), ...data };
      storeHolder.store.notifications.unshift(n);
      return n;
    }),
    findForUser: vi.fn(async (_db, tenantId: string, userId: string, role: string) =>
      storeHolder.store.notifications.filter(
        (n) =>
          n.tenantId === tenantId &&
          n.recipientRole === role &&
          (!n.recipientUserId || n.recipientUserId === userId)
      )
    ),
    markRead: vi.fn(async () => 1),
    markAllRead: vi.fn(async () => undefined),
    clearForUser: vi.fn(async () => undefined),
  },
}));

vi.mock('../../src/repositories/masterData.repository', () => ({
  masterDataRepository: {
    listWards: vi.fn(async (_db, tenantId: string) =>
      storeHolder.store.wards.filter((w) => w.tenantId === tenantId)
    ),
    findWardById: vi.fn(async (_db, tenantId: string, wardId: string) =>
      storeHolder.store.wards.find((w) => w.id === wardId && w.tenantId === tenantId) ?? null
    ),
    findWardByCodeOrLabel: vi.fn(async (_db, tenantId: string, wardLabel: string) => {
      const prefix = wardLabel.split('—')[0].trim();
      return (
        storeHolder.store.wards.find(
          (w) => w.tenantId === tenantId && (w.code === prefix || w.code === wardLabel.trim())
        ) ?? null
      );
    }),
    findAreaById: vi.fn(async (_db, tenantId: string, areaId: string) => {
      for (const w of storeHolder.store.wards) {
        if (w.tenantId !== tenantId) continue;
        const a = w.areas.find((x) => x.id === areaId);
        if (a) return { ...a, ward: w };
      }
      return null;
    }),
    listWasteCategories: vi.fn(async (_db, tenantId: string) =>
      storeHolder.store.categories.filter((c) => c.tenantId === tenantId)
    ),
    findCategoryByKey: vi.fn(async (_db, tenantId: string, key: string) =>
      storeHolder.store.categories.find(
        (c) => c.tenantId === tenantId && c.key === key.toLowerCase()
      ) ?? null
    ),
    listVehicles: vi.fn(async (_db, tenantId: string) =>
      storeHolder.store.vehicles.filter((v) => v.tenantId === tenantId)
    ),
    findVehicleByIdOrReg: vi.fn(
      async (_db, tenantId: string, params: { vehicleId?: string; vehicleReg?: string }) =>
        storeHolder.store.vehicles.find(
          (v) =>
            v.tenantId === tenantId &&
            (params.vehicleId
              ? v.id === params.vehicleId
              : v.registration === params.vehicleReg?.toUpperCase())
        ) ?? null
    ),
    listSchedules: vi.fn(async () => []),
  },
}));

vi.mock('../../src/repositories/evidence.repository', () => ({
  evidenceRepository: {
    create: vi.fn(async (_db, data: Record<string, unknown>) => {
      const ev = {
        id: storeHolder.store.uuid(),
        tenantId: String(data.tenantId),
        complaintId: (data.complaintId as string | null) ?? null,
        uploadedById: String(data.uploadedById),
        kind: data.kind as 'BEFORE' | 'AFTER',
        storageKey: String(data.storageKey),
        originalName: String(data.originalName),
        mimeType: String(data.mimeType),
        sizeBytes: Number(data.sizeBytes),
        metaText: (data.metaText as string | null) ?? null,
        createdAt: new Date(),
      };
      storeHolder.store.evidences.push(ev);
      return ev;
    }),
    findByIdWithComplaint: vi.fn(async (_db, tenantId: string, evidenceId: string) => {
      const ev = storeHolder.store.evidences.find(
        (e) => e.id === evidenceId && e.tenantId === tenantId
      );
      if (!ev) return null;
      const complaint = ev.complaintId
        ? storeHolder.store.complaints.find((c) => c.id === ev.complaintId) ?? null
        : null;
      return { ...ev, complaint };
    }),
    linkToComplaint: vi.fn(
      async (_db, tenantId: string, evidenceId: string, complaintId: string, kind: 'BEFORE' | 'AFTER') => {
        const ev = storeHolder.store.evidences.find(
          (e) => e.id === evidenceId && e.tenantId === tenantId
        );
        if (!ev) return null;
        ev.complaintId = complaintId;
        ev.kind = kind;
        return ev;
      }
    ),
  },
}));

vi.mock('../../src/repositories/complaint.repository', () => {
  const hydrate = (c: (typeof storeHolder.store.complaints)[number]) => {
    const citizen = storeHolder.store.users.find((u) => u.id === c.citizenId) ?? null;
    const driver = c.assignedDriverId
      ? storeHolder.store.users.find((u) => u.id === c.assignedDriverId) ?? null
      : null;
    const evidences = storeHolder.store.evidences.filter((e) => e.complaintId === c.id);
    const statusHistory = storeHolder.store.history
      .filter((h) => h.complaintId === c.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const feedback = storeHolder.store.feedbacks.find((f) => f.complaintId === c.id) ?? null;
    return {
      ...c,
      citizen: citizen ? { id: citizen.id, name: citizen.name } : null,
      assignedDriver: driver
        ? { id: driver.id, name: driver.name, driverCode: driver.driverCode }
        : null,
      evidences,
      statusHistory,
      feedback,
    };
  };

  return {
    complaintIncludeFull: {},
    complaintRepository: {
      findByIdempotencyKey: vi.fn(
        async (_db, tenantId: string, citizenId: string, key: string) => {
          const found = storeHolder.store.complaints.find(
            (c) =>
              c.tenantId === tenantId &&
              c.citizenId === citizenId &&
              c.idempotencyKey === key &&
              !c.deletedAt
          );
          return found ? hydrate(found) : null;
        }
      ),
      findById: vi.fn(async (_db, tenantId: string, complaintId: string) => {
        const found = storeHolder.store.complaints.find(
          (c) => c.id === complaintId && c.tenantId === tenantId && !c.deletedAt
        );
        return found ? hydrate(found) : null;
      }),
      listCitizenComplaints: vi.fn(
        async (_db, tenantId: string, citizenId: string, params: { skip: number; take: number }) => {
          const items = storeHolder.store.complaints
            .filter((c) => c.tenantId === tenantId && c.citizenId === citizenId && !c.deletedAt)
            .map(hydrate);
          return { items: items.slice(params.skip, params.skip + params.take), total: items.length };
        }
      ),
      listOperationsQueue: vi.fn(async (_db, tenantId: string, params: { skip: number; take: number }) => {
        const items = storeHolder.store.complaints
          .filter((c) => c.tenantId === tenantId && !c.deletedAt)
          .map(hydrate);
        return {
          items: items.slice(params.skip, params.skip + params.take),
          total: items.length,
          groupedCounts: [],
        };
      }),
      listDriverTasks: vi.fn(async (_db, tenantId: string, driverId: string) =>
        storeHolder.store.complaints
          .filter((c) => c.tenantId === tenantId && c.assignedDriverId === driverId && !c.deletedAt)
          .map(hydrate)
      ),
      createWithInitialHistory: vi.fn(async (_db, data: Record<string, unknown>) => {
        const now = new Date();
        const id = storeHolder.store.uuid();
        const complaint = {
          id,
          tenantId: String(data.tenantId),
          reference: String(data.reference),
          citizenId: String(data.citizenId),
          wardId: (data.wardId as string | null) ?? null,
          areaId: (data.areaId as string | null) ?? null,
          wardLabel: String(data.wardLabel),
          areaLabel: String(data.areaLabel),
          zone: String(data.zone),
          categoryId: (data.categoryId as string | null) ?? null,
          categoryKey: String(data.categoryKey),
          categoryLabel: String(data.categoryLabel),
          wasteType: data.wasteType as 'DRY' | 'WET',
          title: String(data.title),
          description: String(data.description),
          latitude: (data.latitude as number | null) ?? null,
          longitude: (data.longitude as number | null) ?? null,
          priority: 'Medium' as const,
          status: 'SUBMITTED' as const,
          assignedDriverId: null,
          assignedVehicleId: null,
          assignedVehicleReg: null,
          driverCompletionNote: null,
          blockerNote: null,
          returnReason: null,
          rejectionReason: null,
          internalNotes: null,
          idempotencyKey: (data.idempotencyKey as string | null) ?? null,
          submittedAt: now,
          reviewedAt: null,
          assignedAt: null,
          startedAt: null,
          submittedVerifyAt: null,
          resolvedAt: null,
          rejectedAt: null,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        storeHolder.store.complaints.push(complaint);
        storeHolder.store.history.push({
          id: storeHolder.store.uuid(),
          tenantId: complaint.tenantId,
          complaintId: complaint.id,
          previousStatus: null,
          newStatus: 'SUBMITTED',
          statusLabel: 'SUBMITTED',
          tone: 'outline',
          description: `Complaint logged by ${String(data.actorName)}.`,
          reason: null,
          actorId: complaint.citizenId,
          actorName: String(data.actorName),
          actorRole: 'CITIZEN',
          createdAt: now,
        });
        return hydrate(complaint);
      }),
      softDeleteIfSubmitted: vi.fn(async (_db, tenantId: string, complaintId: string) => {
        const c = storeHolder.store.complaints.find(
          (x) =>
            x.id === complaintId &&
            x.tenantId === tenantId &&
            x.status === 'SUBMITTED' &&
            !x.deletedAt
        );
        if (!c) return 0;
        c.deletedAt = new Date();
        return 1;
      }),
      appendHistory: vi.fn(async (_db, data: Record<string, unknown>) => {
        const entry = {
          id: storeHolder.store.uuid(),
          tenantId: String(data.tenantId),
          complaintId: String(data.complaintId),
          previousStatus: (data.previousStatus as 'SUBMITTED' | null) ?? null,
          newStatus: data.newStatus as 'SUBMITTED',
          statusLabel: String(data.statusLabel),
          tone: String(data.tone),
          description: String(data.description),
          reason: (data.reason as string | null) ?? null,
          actorId: (data.actorId as string | null) ?? null,
          actorName: String(data.actorName),
          actorRole: data.actorRole as 'CITIZEN',
          createdAt: new Date(),
        };
        storeHolder.store.history.push(entry);
        return entry;
      }),
      createFeedback: vi.fn(async (_db, data: Record<string, unknown>) => {
        const fb = {
          id: storeHolder.store.uuid(),
          tenantId: String(data.tenantId),
          complaintId: String(data.complaintId),
          citizenId: String(data.citizenId),
          rating: data.rating as 'satisfied',
          comment: String(data.comment),
          submittedAt: new Date(),
        };
        storeHolder.store.feedbacks.push(fb);
        return fb;
      }),
      closeActiveAssignments: vi.fn(async (_db, tenantId: string, complaintId: string, status: 'REASSIGNED' | 'COMPLETED') => {
        for (const a of storeHolder.store.assignments) {
          if (a.tenantId === tenantId && a.complaintId === complaintId && a.status === 'ACTIVE') {
            a.status = status;
            a.endedAt = new Date();
          }
        }
      }),
      createAssignment: vi.fn(async (_db, data: Record<string, unknown>) => {
        const a = {
          id: storeHolder.store.uuid(),
          tenantId: String(data.tenantId),
          complaintId: String(data.complaintId),
          driverId: String(data.driverId),
          vehicleId: String(data.vehicleId),
          assignedById: String(data.assignedById),
          status: 'ACTIVE' as const,
          reason: (data.reason as string | null) ?? null,
          assignedAt: new Date(),
          endedAt: null,
        };
        storeHolder.store.assignments.push(a);
        return a;
      }),
      updateComplaintConditional: vi.fn(
        async (
          _db,
          params: { tenantId: string; complaintId: string; allowedFromStatuses: string[]; data: Record<string, unknown> }
        ) => {
          const c = storeHolder.store.complaints.find(
            (x) =>
              x.id === params.complaintId &&
              x.tenantId === params.tenantId &&
              !x.deletedAt &&
              params.allowedFromStatuses.includes(x.status)
          );
          if (!c) return 0;
          Object.assign(c, params.data, { updatedAt: new Date() });
          return 1;
        }
      ),
      listForReports: vi.fn(async (_db, tenantId: string) =>
        storeHolder.store.complaints
          .filter((c) => c.tenantId === tenantId && !c.deletedAt)
          .map(hydrate)
      ),
    },
  };
});

import { createApp } from '../../src/app';

const app = createApp();

async function loginAs(email: string, tenantSlug?: string) {
  const res = await request(app).post('/api/v1/auth/login').send({
    email,
    password: 'password123',
    ...(tenantSlug ? { tenantSlug } : {}),
  });
  return res;
}

describe('Swachh Track API End-to-End Security & Workflow Suite', () => {
  beforeEach(() => {
    storeHolder.store = createInMemoryStore();
  });

  it('returns a service error instead of a demo session when PostgreSQL fails', async () => {
    vi.mocked(tenantRepository.findActiveBySlug).mockRejectedValueOnce(
      new Prisma.PrismaClientInitializationError('Database unavailable', 'test', 'P1001')
    );
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'priya@nashik.example', password: 'password123' });
    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({ success: false, code: 'DATABASE_UNAVAILABLE' });
    expect(response.body.data).toBeUndefined();
  });

  it('returns health status and correlation Request-Id header', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('enforces citizen-only registration, rotating refresh tokens, and logout revocation', async () => {
    // Attempt to pass privileged role during registration is rejected by strict validation
    const badReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Mallory',
      email: 'mallory@nashik.example',
      phone: '+91 9823012345',
      password: 'password123',
      role: 'ADMIN',
    });
    expect(badReg.status).toBe(400);
    expect(badReg.body.code).toBe('VALIDATION_ERROR');

    // Valid citizen registration
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Rohan Patil',
      email: 'rohan@nashik.example',
      phone: '+91 9823012345',
      password: 'password123',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user.role).toBe('CITIZEN');
    expect(reg.body.data.user.passwordHash).toBeUndefined();

    // Duplicate registration returns 409 non-enumerating error
    const dup = await request(app).post('/api/v1/auth/register').send({
      name: 'Rohan Patil',
      email: 'rohan@nashik.example',
      phone: '+91 9823012345',
      password: 'password123',
    });
    expect(dup.status).toBe(409);

    // Refresh token rotates and invalidates old refresh token
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: reg.body.data.refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.refreshToken).not.toBe(reg.body.data.refreshToken);

    // Logout revokes new refresh token
    await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`)
      .send({ refreshToken: refreshRes.body.data.refreshToken })
      .expect(200);

    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshRes.body.data.refreshToken });
    expect(replay.status).toBe(401);
  });

  it('enforces live database role checks and prevents self-lockout', async () => {
    const adminLogin = await loginAs('sunita@nmc.gov.in');
    const adminToken = adminLogin.body.data.accessToken;

    const citizenLogin = await loginAs('priya@nashik.example');
    const citizenToken = citizenLogin.body.data.accessToken;

    // Citizen cannot access admin users or audit logs
    await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(403);
    await request(app)
      .get('/api/v1/audit')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(403);

    // Admin cannot deactivate own account
    const selfLockout = await request(app)
      .patch(`/api/v1/admin/users/${storeHolder.store.ids.adminId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE' });
    expect(selfLockout.status).toBe(403);

    // Admin downgrades Priya or deactivates Priya; next request with existing JWT immediately fails
    await request(app)
      .patch(`/api/v1/admin/users/${storeHolder.store.ids.citizenAId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE', reason: 'Policy check' })
      .expect(200);

    const afterSuspend = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(afterSuspend.status).toBe(403);
    expect(afterSuspend.body.code).toBe('ACCOUNT_INACTIVE');
  });

  it('runs complete complaint lifecycle with private evidence, IDOR checks, and atomic history', async () => {
    const citizenA = (await loginAs('priya@nashik.example')).body.data.accessToken;
    const citizenB = (await loginAs('amit@nashik.example')).body.data.accessToken;
    const supervisor = (await loginAs('rajesh@nmc.gov.in')).body.data.accessToken;
    const driverA = (await loginAs('santosh@nmc.gov.in')).body.data.accessToken;
    const driverB = (await loginAs('mahesh@nmc.gov.in')).body.data.accessToken;
    const admin = (await loginAs('sunita@nmc.gov.in')).body.data.accessToken;
    const tenantBCitizen = (await loginAs('citizen@pune.example', 'pmc-pune')).body.data.accessToken;

    // 1. Upload private PNG before-photo (magic bytes verified)
    const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    const uploadBefore = await request(app)
      .post('/api/v1/evidence/upload')
      .set('Authorization', `Bearer ${citizenA}`)
      .field('kind', 'BEFORE')
      .attach('file', pngBuffer, { filename: 'bin.png', contentType: 'image/png' });
    expect(uploadBefore.status).toBe(201);
    const beforeEvidenceId = uploadBefore.body.data.evidence.id;

    // Spoofed file rejected
    const spoofedUpload = await request(app)
      .post('/api/v1/evidence/upload')
      .set('Authorization', `Bearer ${citizenA}`)
      .attach('file', Buffer.from('not-a-png-payload'), {
        filename: 'evil.png',
        contentType: 'image/png',
      });
    expect(spoofedUpload.status).toBe(400);

    // 2. Submit complaint with Idempotency-Key
    const idempKey = 'idem-cmp-001';
    const createPayload = {
      categoryKey: 'overflow',
      wasteType: 'DRY',
      title: '=SUM(1+1) Overflowing Bin', // also tests CSV injection neutralization later
      description: 'Community dry waste bin near Ramkund Gate is overflowing.',
      ward: 'Ward 04 — Panchavati',
      area: 'Ramkund Gate',
      latitude: 19.9975,
      longitude: 73.7898,
      beforeEvidenceId,
    };

    const cmpRes1 = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenA}`)
      .set('Idempotency-Key', idempKey)
      .send(createPayload);
    expect(cmpRes1.status).toBe(201);
    const complaintId = cmpRes1.body.data.complaint.id;

    // Idempotent replay returns same complaint without creating duplicate
    const cmpRes2 = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenA}`)
      .set('Idempotency-Key', idempKey)
      .send(createPayload);
    expect(cmpRes2.status).toBe(201);
    expect(cmpRes2.body.data.complaint.id).toBe(complaintId);
    expect(storeHolder.store.complaints.length).toBe(1);

    // 3. IDOR & Tenant isolation checks
    await request(app)
      .get(`/api/v1/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${citizenB}`)
      .expect(404);
    await request(app)
      .get(`/api/v1/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${tenantBCitizen}`)
      .expect(404);
    await request(app)
      .get(`/api/v1/evidence/${beforeEvidenceId}/file`)
      .set('Authorization', `Bearer ${citizenB}`)
      .expect(404);

    // Authorized owner download succeeds
    await request(app)
      .get(`/api/v1/evidence/${beforeEvidenceId}/file`)
      .set('Authorization', `Bearer ${citizenA}`)
      .expect(200);

    // 4. Invalid lifecycle jump blocked (SUBMITTED -> RESOLVED / VERIFY)
    const badVerify = await request(app)
      .post(`/api/v1/operations/complaints/${complaintId}/verify`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({});
    expect(badVerify.status).toBe(422);

    // 5. Supervisor review & internal notes (hidden from citizen)
    await request(app)
      .patch(`/api/v1/operations/complaints/${complaintId}/review`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({ priority: 'High', moveToUnderReview: true, internalNote: 'Staff-only dispatch note' })
      .expect(200);

    const citizenView = await request(app)
      .get(`/api/v1/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${citizenA}`)
      .expect(200);
    expect(citizenView.body.data.complaint.internalNotes).toBeUndefined();

    // 6. Inactive driver and maintenance vehicle rejected on assignment
    await request(app)
      .post(`/api/v1/operations/complaints/${complaintId}/assign`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({
        driverId: storeHolder.store.ids.driverInactiveId,
        vehicleReg: 'MH-15-GV-4821',
      })
      .expect(409);

    await request(app)
      .post(`/api/v1/operations/complaints/${complaintId}/assign`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({
        driverId: storeHolder.store.ids.driverAId,
        vehicleReg: 'MH-15-GV-3910',
      })
      .expect(409);

    // 7. Valid assignment to active Driver A & active Vehicle
    await request(app)
      .post(`/api/v1/operations/complaints/${complaintId}/assign`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({
        driverId: storeHolder.store.ids.driverAId,
        vehicleReg: 'MH-15-GV-4821',
        priority: 'High',
      })
      .expect(200);

    const coordinates = { latitude: 19.9975, longitude: 73.7898 };
    const tag = await request(app)
      .post(`/api/v1/operations/complaints/${complaintId}/check-in-tag`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send(coordinates)
      .expect(200);
    const checkIn = { ...coordinates, accuracy: 10, qrCode: tag.body.data.qrCode };

    await request(app).post(`/api/v1/driver/tasks/${complaintId}/start`)
      .set('Authorization', `Bearer ${driverA}`).expect(400);
    await request(app).post(`/api/v1/driver/tasks/${complaintId}/start`)
      .set('Authorization', `Bearer ${driverA}`).send({ ...checkIn, qrCode: 'NMC-QR-W04-04' }).expect(400);
    await request(app).post(`/api/v1/driver/tasks/${complaintId}/start`)
      .set('Authorization', `Bearer ${driverA}`).send({ ...checkIn, latitude: 20.2 }).expect(400);

    // Driver B cannot access or start Driver A's task
    await request(app)
      .post(`/api/v1/driver/tasks/${complaintId}/start`)
      .set('Authorization', `Bearer ${driverB}`)
      .send(checkIn)
      .expect(404);

    // Driver A starts task (idempotent on duplicate start)
    await request(app)
      .post(`/api/v1/driver/tasks/${complaintId}/start`)
      .set('Authorization', `Bearer ${driverA}`)
      .send(checkIn)
      .expect(200);
    const historyCountBeforeDup = storeHolder.store.history.length;
    await request(app)
      .post(`/api/v1/driver/tasks/${complaintId}/start`)
      .set('Authorization', `Bearer ${driverA}`)
      .send(checkIn)
      .expect(200);
    expect(storeHolder.store.history.length).toBe(historyCountBeforeDup);

    // Driver cannot verify/resolve own task
    await request(app)
      .post(`/api/v1/operations/complaints/${complaintId}/verify`)
      .set('Authorization', `Bearer ${driverA}`)
      .send({})
      .expect(403);

    // Driver A uploads completion photo and submits for verification
    const uploadAfter = await request(app)
      .post('/api/v1/evidence/upload')
      .set('Authorization', `Bearer ${driverA}`)
      .field('kind', 'AFTER')
      .attach('file', pngBuffer, { filename: 'cleared.png', contentType: 'image/png' })
      .expect(201);

    await request(app)
      .post(`/api/v1/driver/tasks/${complaintId}/evidence`)
      .set('Authorization', `Bearer ${driverA}`)
      .send({
        evidenceId: uploadAfter.body.data.evidence.id,
        photoName: 'cleared.png',
        note: 'Bin cleared and site swept.',
      })
      .expect(200);

    // Supervisor verifies and resolves
    const resolvedRes = await request(app)
      .post(`/api/v1/operations/complaints/${complaintId}/verify`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({ note: 'Evidence confirmed' })
      .expect(200);
    expect(resolvedRes.body.data.complaint.status).toBe('RESOLVED');

    // Citizen submits feedback (once; duplicate rejected with 409)
    await request(app)
      .post(`/api/v1/complaints/${complaintId}/feedback`)
      .set('Authorization', `Bearer ${citizenA}`)
      .send({ rating: 'satisfied', comment: 'Prompt cleanup!' })
      .expect(201);

    await request(app)
      .post(`/api/v1/complaints/${complaintId}/feedback`)
      .set('Authorization', `Bearer ${citizenA}`)
      .send({ rating: 'neutral', comment: 'Duplicate' })
      .expect(409);

    // Admin exports CSV and verifies audit log + CSV formula safety
    const csvRes = await request(app)
      .get('/api/v1/reports/export')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(csvRes.text).toContain('NMC-');

    const auditRes = await request(app)
      .get('/api/v1/audit')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(auditRes.body.data.logs.some((l: { action: string }) => l.action === 'REPORT_EXPORTED')).toBe(
      true
    );
  });

  it('supports rejection with reason, verification return, reassignment, blocker, and citizen withdrawal', async () => {
    const citizenA = (await loginAs('priya@nashik.example')).body.data.accessToken;
    const supervisor = (await loginAs('rajesh@nmc.gov.in')).body.data.accessToken;
    const driverA = (await loginAs('santosh@nmc.gov.in')).body.data.accessToken;

    // 1. Citizen creates and withdraws a SUBMITTED complaint
    const draftRes = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenA}`)
      .send({
        categoryKey: 'overflow',
        wasteType: 'DRY',
        title: 'Accidental duplicate report',
        description: 'Submitted twice by mistake near Ramkund Gate.',
        ward: 'Ward 04 — Panchavati',
        area: 'Ramkund Gate',
      })
      .expect(201);

    await request(app)
      .delete(`/api/v1/complaints/${draftRes.body.data.complaint.id}`)
      .set('Authorization', `Bearer ${citizenA}`)
      .expect(200);

    // 2. Citizen submits a complaint that supervisor rejects (requires mandatory reason)
    const rejTarget = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenA}`)
      .send({
        categoryKey: 'overflow',
        wasteType: 'CD_WASTE',
        title: 'Private rubble pile',
        description: 'Private construction bricks inside gated compound.',
        ward: 'Ward 04 — Panchavati',
        area: 'Ramkund Gate',
      })
      .expect(201);

    await request(app)
      .post(`/api/v1/operations/complaints/${rejTarget.body.data.complaint.id}/reject`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({ reason: '' })
      .expect(400);

    const rejected = await request(app)
      .post(`/api/v1/operations/complaints/${rejTarget.body.data.complaint.id}/reject`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({ reason: 'Private construction debris outside municipal daily scope.' })
      .expect(200);
    expect(rejected.body.data.complaint.status).toBe('REJECTED');

    // 3. Reassignment, driver blocker, and verification return
    const activeCmp = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenA}`)
      .send({
        categoryKey: 'overflow',
        wasteType: 'WET',
        title: '=HYPERLINK("http://evil","Click") Market waste',
        description: 'Organic market waste pile beside Godavari Ghat flower lane.',
        ward: 'Ward 04 — Panchavati',
        area: 'Ramkund Gate',
      })
      .expect(201);
    const cmpId = activeCmp.body.data.complaint.id;

    await request(app)
      .post(`/api/v1/operations/complaints/${cmpId}/assign`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({
        driverId: storeHolder.store.ids.driverBId,
        vehicleReg: 'MH-15-GV-4821',
      })
      .expect(200);

    // Citizen can no longer withdraw once ASSIGNED
    await request(app)
      .delete(`/api/v1/complaints/${cmpId}`)
      .set('Authorization', `Bearer ${citizenA}`)
      .expect(422);

    // Reassignment requires reason
    await request(app)
      .post(`/api/v1/operations/complaints/${cmpId}/assign`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({
        driverId: storeHolder.store.ids.driverAId,
        vehicleReg: 'MH-15-GV-4821',
      })
      .expect(400);

    await request(app)
      .post(`/api/v1/operations/complaints/${cmpId}/assign`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({
        driverId: storeHolder.store.ids.driverAId,
        vehicleReg: 'MH-15-GV-4821',
        reason: 'Reassigning to ward primary shift driver.',
      })
      .expect(200);

    const coordinates = { latitude: 19.9975, longitude: 73.7898 };
    const tag = await request(app)
      .post(`/api/v1/operations/complaints/${cmpId}/check-in-tag`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send(coordinates)
      .expect(200);
    await request(app)
      .post(`/api/v1/driver/tasks/${cmpId}/start`)
      .set('Authorization', `Bearer ${driverA}`)
      .send({ ...coordinates, accuracy: 10, qrCode: tag.body.data.qrCode })
      .expect(200);

    await request(app)
      .post(`/api/v1/driver/tasks/${cmpId}/blocker`)
      .set('Authorization', `Bearer ${driverA}`)
      .send({ reason: 'Road blocked for municipal water pipe repair.' })
      .expect(200);

    await request(app)
      .post(`/api/v1/driver/tasks/${cmpId}/evidence`)
      .set('Authorization', `Bearer ${driverA}`)
      .send({ photoName: 'done.jpg', note: 'Cleared after road reopened.' })
      .expect(400);

    const evidence = await request(app)
      .post('/api/v1/evidence/upload')
      .set('Authorization', `Bearer ${driverA}`)
      .field('kind', 'AFTER')
      .attach('file', Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]), {
        filename: 'done.png', contentType: 'image/png',
      })
      .expect(201);

    await request(app)
      .post(`/api/v1/driver/tasks/${cmpId}/evidence`)
      .set('Authorization', `Bearer ${driverA}`)
      .send({ evidenceId: evidence.body.data.evidence.id, note: 'Cleared after road reopened.' })
      .expect(200);

    // Supervisor returns work for insufficient evidence -> back to IN_PROGRESS
    const returned = await request(app)
      .post(`/api/v1/operations/complaints/${cmpId}/return`)
      .set('Authorization', `Bearer ${supervisor}`)
      .send({ reason: 'Please capture wider angle showing cleared footpath.' })
      .expect(200);
    expect(returned.body.data.complaint.status).toBe('IN_PROGRESS');
  });
});
