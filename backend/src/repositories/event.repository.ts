import { EventPickupStatus, Prisma, WasteType } from '@prisma/client';
import { DbClient } from '../config/database';

export const eventRepository = {
  async list(
    db: DbClient,
    tenantId: string,
    filter: { citizenId?: string; assignedDriverId?: string }
  ) {
    const where: Prisma.EventPickupRequestWhereInput = {
      tenantId,
      ...(filter.citizenId ? { citizenId: filter.citizenId } : {}),
      ...(filter.assignedDriverId ? { assignedDriverId: filter.assignedDriverId } : {}),
    };
    return db.eventPickupRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  },

  async findById(db: DbClient, tenantId: string, eventId: string) {
    return db.eventPickupRequest.findFirst({
      where: { id: eventId, tenantId },
    });
  },

  async create(
    db: DbClient,
    data: {
      tenantId: string;
      reference: string;
      citizenId: string;
      citizenName: string;
      citizenPhone: string;
      eventName: string;
      eventDate: string;
      timeWindow: string;
      guestScale: string;
      wasteType: WasteType;
      ward: string;
      areaAddress: string;
      assignedVehicleReg: string;
      assignedDriverId?: string | null;
      assignedDriverName?: string | null;
      notes?: string | null;
    }
  ) {
    return db.eventPickupRequest.create({ data });
  },

  async updateStatusConditional(
    db: DbClient,
    params: {
      tenantId: string;
      eventId: string;
      allowedFromStatuses: EventPickupStatus[];
      data: Prisma.EventPickupRequestUncheckedUpdateManyInput;
    }
  ): Promise<number> {
    const res = await db.eventPickupRequest.updateMany({
      where: {
        id: params.eventId,
        tenantId: params.tenantId,
        status: { in: params.allowedFromStatuses },
      },
      data: params.data,
    });
    return res.count;
  },
};
