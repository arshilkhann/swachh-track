import {
  AssignmentStatus,
  ComplaintStatus,
  FeedbackRating,
  PriorityLevel,
  Prisma,
  UserRole,
  WasteType,
} from '@prisma/client';
import { DbClient } from '../config/database';

export const complaintIncludeFull = {
  citizen: { select: { id: true, name: true } },
  assignedDriver: { select: { id: true, name: true, driverCode: true } },
  evidences: {
    select: {
      id: true,
      kind: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      metaText: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  },
  statusHistory: {
    orderBy: { createdAt: 'desc' },
  },
  feedback: true,
} satisfies Prisma.ComplaintInclude;

export const complaintRepository = {
  async findByIdempotencyKey(
    db: DbClient,
    tenantId: string,
    citizenId: string,
    idempotencyKey: string
  ) {
    return db.complaint.findFirst({
      where: { tenantId, citizenId, idempotencyKey, deletedAt: null },
      include: complaintIncludeFull,
    });
  },

  async findById(db: DbClient, tenantId: string, complaintId: string) {
    return db.complaint.findFirst({
      where: { id: complaintId, tenantId, deletedAt: null },
      include: complaintIncludeFull,
    });
  },

  async listCitizenComplaints(
    db: DbClient,
    tenantId: string,
    citizenId: string,
    params: {
      status?: ComplaintStatus;
      categoryKey?: string;
      search?: string;
      skip: number;
      take: number;
    }
  ) {
    const where: Prisma.ComplaintWhereInput = {
      tenantId,
      citizenId,
      deletedAt: null,
      ...(params.status ? { status: params.status } : {}),
      ...(params.categoryKey ? { categoryKey: params.categoryKey } : {}),
      ...(params.search
        ? {
            OR: [
              { reference: { contains: params.search, mode: 'insensitive' } },
              { title: { contains: params.search, mode: 'insensitive' } },
              { areaLabel: { contains: params.search, mode: 'insensitive' } },
              { wardLabel: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.complaint.findMany({
        where,
        include: complaintIncludeFull,
        orderBy: { createdAt: 'desc' },
        skip: params.skip,
        take: params.take,
      }),
      db.complaint.count({ where }),
    ]);

    return { items, total };
  },

  async listOperationsQueue(
    db: DbClient,
    tenantId: string,
    params: {
      status?: ComplaintStatus | 'ALL' | 'ALL_ACTIVE';
      ward?: string;
      categoryKey?: string;
      priority?: PriorityLevel;
      fromDate?: Date;
      toDate?: Date;
      search?: string;
      skip: number;
      take: number;
    }
  ) {
    const statusFilter: Prisma.ComplaintWhereInput =
      params.status === 'ALL_ACTIVE' || !params.status
        ? params.status === 'ALL_ACTIVE'
          ? { status: { notIn: ['RESOLVED', 'REJECTED'] } }
          : {}
        : params.status === 'ALL'
          ? {}
          : { status: params.status };

    const dateFilter: Prisma.ComplaintWhereInput =
      params.fromDate || params.toDate
        ? {
            submittedAt: {
              ...(params.fromDate ? { gte: params.fromDate } : {}),
              ...(params.toDate ? { lte: params.toDate } : {}),
            },
          }
        : {};

    const where: Prisma.ComplaintWhereInput = {
      tenantId,
      deletedAt: null,
      ...statusFilter,
      ...dateFilter,
      ...(params.ward ? { wardLabel: { startsWith: params.ward, mode: 'insensitive' } } : {}),
      ...(params.categoryKey ? { categoryKey: params.categoryKey } : {}),
      ...(params.priority ? { priority: params.priority } : {}),
      ...(params.search
        ? {
            OR: [
              { reference: { contains: params.search, mode: 'insensitive' } },
              { areaLabel: { contains: params.search, mode: 'insensitive' } },
              { categoryLabel: { contains: params.search, mode: 'insensitive' } },
              { title: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total, groupedCounts] = await Promise.all([
      db.complaint.findMany({
        where,
        include: complaintIncludeFull,
        orderBy: { createdAt: 'desc' },
        skip: params.skip,
        take: params.take,
      }),
      db.complaint.count({ where }),
      db.complaint.groupBy({
        by: ['status'],
        where: { tenantId, deletedAt: null },
        _count: { _all: true },
      }),
    ]);

    return { items, total, groupedCounts };
  },

  async listDriverTasks(db: DbClient, tenantId: string, driverId: string) {
    return db.complaint.findMany({
      where: {
        tenantId,
        assignedDriverId: driverId,
        deletedAt: null,
      },
      include: complaintIncludeFull,
      orderBy: { updatedAt: 'desc' },
    });
  },

  async createWithInitialHistory(
    db: DbClient,
    data: {
      tenantId: string;
      reference: string;
      citizenId: string;
      wardId?: string | null;
      areaId?: string | null;
      wardLabel: string;
      areaLabel: string;
      zone: string;
      categoryId?: string | null;
      categoryKey: string;
      categoryLabel: string;
      wasteType: WasteType;
      title: string;
      description: string;
      latitude?: number | null;
      longitude?: number | null;
      idempotencyKey?: string | null;
      actorName: string;
    }
  ) {
    return db.complaint.create({
      data: {
        tenantId: data.tenantId,
        reference: data.reference,
        citizenId: data.citizenId,
        wardId: data.wardId,
        areaId: data.areaId,
        wardLabel: data.wardLabel,
        areaLabel: data.areaLabel,
        zone: data.zone,
        categoryId: data.categoryId,
        categoryKey: data.categoryKey,
        categoryLabel: data.categoryLabel,
        wasteType: data.wasteType,
        title: data.title,
        description: data.description,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        priority: 'Medium',
        status: 'SUBMITTED',
        idempotencyKey: data.idempotencyKey ?? null,
        statusHistory: {
          create: {
            tenantId: data.tenantId,
            previousStatus: null,
            newStatus: 'SUBMITTED',
            statusLabel: 'SUBMITTED',
            tone: 'outline',
            description: `Complaint logged by ${data.actorName} with reference ${data.reference}.`,
            actorId: data.citizenId,
            actorName: data.actorName,
            actorRole: 'CITIZEN',
          },
        },
      },
      include: complaintIncludeFull,
    });
  },

  async softDeleteIfSubmitted(db: DbClient, tenantId: string, complaintId: string): Promise<number> {
    const res = await db.complaint.updateMany({
      where: {
        id: complaintId,
        tenantId,
        status: 'SUBMITTED',
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    });
    return res.count;
  },

  async appendHistory(
    db: DbClient,
    data: {
      tenantId: string;
      complaintId: string;
      previousStatus: ComplaintStatus | null;
      newStatus: ComplaintStatus;
      statusLabel: string;
      tone: string;
      description: string;
      reason?: string | null;
      actorId: string;
      actorName: string;
      actorRole: UserRole;
    }
  ) {
    return db.complaintStatusHistory.create({ data });
  },

  async listHistory(db: DbClient, tenantId: string, complaintId: string) {
    return db.complaintStatusHistory.findMany({
      where: { tenantId, complaintId },
      orderBy: { createdAt: 'desc' },
    });
  },

  async createFeedback(
    db: DbClient,
    data: {
      tenantId: string;
      complaintId: string;
      citizenId: string;
      rating: FeedbackRating;
      comment: string;
    }
  ) {
    return db.complaintFeedback.create({ data });
  },

  async closeActiveAssignments(
    db: DbClient,
    tenantId: string,
    complaintId: string,
    nextStatus: AssignmentStatus
  ) {
    await db.assignment.updateMany({
      where: { tenantId, complaintId, status: 'ACTIVE' },
      data: { status: nextStatus, endedAt: new Date() },
    });
  },

  async createAssignment(
    db: DbClient,
    data: {
      tenantId: string;
      complaintId: string;
      driverId: string;
      vehicleId: string;
      assignedById: string;
      reason?: string | null;
    }
  ) {
    return db.assignment.create({
      data: {
        ...data,
        status: 'ACTIVE',
      },
    });
  },

  async updateComplaintConditional(
    db: DbClient,
    params: {
      tenantId: string;
      complaintId: string;
      allowedFromStatuses: ComplaintStatus[];
      data: Prisma.ComplaintUncheckedUpdateManyInput;
    }
  ): Promise<number> {
    const res = await db.complaint.updateMany({
      where: {
        id: params.complaintId,
        tenantId: params.tenantId,
        deletedAt: null,
        status: { in: params.allowedFromStatuses },
      },
      data: params.data,
    });
    return res.count;
  },

  async listForReports(
    db: DbClient,
    tenantId: string,
    params: {
      fromDate?: Date;
      toDate?: Date;
      ward?: string;
      categoryKey?: string;
      status?: ComplaintStatus;
    }
  ) {
    return db.complaint.findMany({
      where: {
        tenantId,
        deletedAt: null,
        ...(params.fromDate || params.toDate
          ? {
              submittedAt: {
                ...(params.fromDate ? { gte: params.fromDate } : {}),
                ...(params.toDate ? { lte: params.toDate } : {}),
              },
            }
          : {}),
        ...(params.ward ? { wardLabel: { startsWith: params.ward, mode: 'insensitive' } } : {}),
        ...(params.categoryKey ? { categoryKey: params.categoryKey } : {}),
        ...(params.status ? { status: params.status } : {}),
      },
      include: {
        assignedDriver: { select: { id: true, name: true } },
        feedback: { select: { rating: true } },
      },
      orderBy: { submittedAt: 'desc' },
    });
  },
};
