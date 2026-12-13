import { RecordStatus, VehicleStatus, WasteType } from '@prisma/client';
import { DbClient } from '../config/database';

export const masterDataRepository = {
  async listWards(db: DbClient, tenantId: string, activeOnly = false) {
    return db.ward.findMany({
      where: { tenantId, ...(activeOnly ? { status: 'ACTIVE' } : {}) },
      include: {
        areas: {
          where: activeOnly ? { status: 'ACTIVE' } : undefined,
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { code: 'asc' },
    });
  },

  async findWardById(db: DbClient, tenantId: string, wardId: string) {
    return db.ward.findFirst({
      where: { id: wardId, tenantId },
      include: { areas: true },
    });
  },

  async findWardByCodeOrLabel(db: DbClient, tenantId: string, wardLabel: string) {
    const codePrefix = wardLabel.split('—')[0].trim();
    return db.ward.findFirst({
      where: {
        tenantId,
        OR: [{ code: codePrefix }, { code: wardLabel.trim() }],
      },
      include: { areas: true },
    });
  },

  async findAreaById(db: DbClient, tenantId: string, areaId: string) {
    return db.area.findFirst({
      where: { id: areaId, tenantId },
      include: { ward: true },
    });
  },

  async createWardWithAreas(
    db: DbClient,
    tenantId: string,
    data: { code: string; name: string; zone: string; areas: string[] }
  ) {
    return db.ward.create({
      data: {
        tenantId,
        code: data.code,
        name: data.name,
        zone: data.zone,
        areas: {
          create: data.areas.map((areaName) => ({
            tenantId,
            name: areaName,
          })),
        },
      },
      include: { areas: true },
    });
  },

  async updateWard(
    db: DbClient,
    tenantId: string,
    wardId: string,
    data: { name?: string; zone?: string; status?: RecordStatus }
  ) {
    const existing = await db.ward.findFirst({ where: { id: wardId, tenantId } });
    if (!existing) return null;
    return db.ward.update({
      where: { id: existing.id },
      data,
      include: { areas: true },
    });
  },

  async listWasteCategories(db: DbClient, tenantId: string, activeOnly = false) {
    return db.wasteCategory.findMany({
      where: { tenantId, ...(activeOnly ? { status: 'ACTIVE' } : {}) },
      orderBy: { key: 'asc' },
    });
  },

  async findCategoryByKey(db: DbClient, tenantId: string, key: string) {
    return db.wasteCategory.findFirst({
      where: { tenantId, key: key.toLowerCase() },
    });
  },

  async createWasteCategory(
    db: DbClient,
    tenantId: string,
    data: { key: string; label: string; defaultWasteType: WasteType; description?: string }
  ) {
    return db.wasteCategory.create({
      data: { tenantId, ...data },
    });
  },

  async updateWasteCategory(
    db: DbClient,
    tenantId: string,
    categoryId: string,
    data: {
      label?: string;
      defaultWasteType?: WasteType;
      description?: string | null;
      status?: RecordStatus;
    }
  ) {
    const existing = await db.wasteCategory.findFirst({ where: { id: categoryId, tenantId } });
    if (!existing) return null;
    return db.wasteCategory.update({
      where: { id: existing.id },
      data,
    });
  },

  async listVehicles(db: DbClient, tenantId: string, activeOnly = false) {
    return db.vehicle.findMany({
      where: { tenantId, ...(activeOnly ? { status: 'ACTIVE' } : {}) },
      orderBy: { registration: 'asc' },
    });
  },

  async findVehicleByIdOrReg(
    db: DbClient,
    tenantId: string,
    params: { vehicleId?: string; vehicleReg?: string }
  ) {
    return db.vehicle.findFirst({
      where: {
        tenantId,
        ...(params.vehicleId
          ? { id: params.vehicleId }
          : { registration: params.vehicleReg?.toUpperCase() }),
      },
    });
  },

  async createVehicle(
    db: DbClient,
    tenantId: string,
    data: { registration: string; type: string; zone: string }
  ) {
    return db.vehicle.create({
      data: { tenantId, ...data },
    });
  },

  async updateVehicleStatus(
    db: DbClient,
    tenantId: string,
    vehicleId: string,
    status: VehicleStatus
  ) {
    const existing = await db.vehicle.findFirst({ where: { id: vehicleId, tenantId } });
    if (!existing) return null;
    return db.vehicle.update({
      where: { id: existing.id },
      data: { status },
    });
  },

  async listSchedules(db: DbClient, tenantId: string, activeOnly = false) {
    const vehicles = activeOnly
      ? await db.vehicle.findMany({ where: { tenantId, status: 'ACTIVE' }, select: { registration: true } })
      : [];
    return db.collectionSchedule.findMany({
      where: {
        tenantId,
        ...(activeOnly ? {
          status: 'ACTIVE',
          division: { not: null },
          routeCode: { not: null },
          sourceRef: { not: null },
          streams: { isEmpty: false },
          effectiveFrom: { lte: new Date() },
          vehicleReg: { in: vehicles.map(vehicle => vehicle.registration) },
        } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  async createSchedule(
    db: DbClient,
    tenantId: string,
    data: {
      wardArea: string;
      division: string;
      routeCode: string;
      sourceRef: string;
      streams: string[];
      windowIst: string;
      frequency: string;
      vehicleReg: string;
      effectiveFrom?: Date;
    }
  ) {
    return db.collectionSchedule.create({
      data: { tenantId, ...data },
    });
  },

  async updateScheduleStatus(
    db: DbClient,
    tenantId: string,
    scheduleId: string,
    status: RecordStatus
  ) {
    const existing = await db.collectionSchedule.findFirst({ where: { id: scheduleId, tenantId } });
    if (!existing) return null;
    return db.collectionSchedule.update({
      where: { id: existing.id },
      data: { status },
    });
  },
};
