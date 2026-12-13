import { RecordStatus, VehicleStatus, WasteType } from '@prisma/client';
import { runWithTenant } from '../config/database';
import { AuthContext } from '../middlewares/auth.middleware';
import { auditRepository } from '../repositories/audit.repository';
import { masterDataRepository } from '../repositories/masterData.repository';
import { NotFoundError } from '../utils/errors';
import { notificationService } from './notification.service';

function normalizeVehicleStatusInput(raw: string): VehicleStatus {
  const upper = raw.toUpperCase();
  if (upper === 'MAINTENANCE') return 'MAINTENANCE';
  if (upper === 'INACTIVE') return 'INACTIVE';
  return 'ACTIVE';
}

function serializeVehicle(v: {
  id: string;
  registration: string;
  type: string;
  zone: string;
  status: VehicleStatus;
}) {
  return {
    id: v.id,
    registration: v.registration,
    type: v.type,
    zone: v.zone,
    status:
      v.status === 'ACTIVE'
        ? 'Active'
        : v.status === 'MAINTENANCE'
          ? 'Maintenance'
          : 'Inactive',
    rawStatus: v.status,
  };
}

export const masterDataService = {
  async getBootstrap(tenantId: string, activeOnly = false) {
    return runWithTenant(tenantId, async (tx) => {
      const [wards, wasteCategories, vehicles, schedules] = await Promise.all([
        masterDataRepository.listWards(tx, tenantId, activeOnly),
        masterDataRepository.listWasteCategories(tx, tenantId, activeOnly),
        masterDataRepository.listVehicles(tx, tenantId, activeOnly),
        masterDataRepository.listSchedules(tx, tenantId, activeOnly),
      ]);

      return {
        wards: wards.map((w) => ({
          id: w.id,
          code: w.code,
          name: w.name,
          zone: w.zone,
          status: w.status,
          areas: w.areas.map((a) => a.name),
          areaRecords: w.areas.map((a) => ({ id: a.id, name: a.name, status: a.status })),
        })),
        wasteCategories,
        vehicles: vehicles.map(serializeVehicle),
        schedules: schedules.map((s) => ({
          id: s.id,
          wardArea: s.wardArea,
          division: s.division,
          routeCode: s.routeCode,
          ...(!activeOnly ? { sourceRef: s.sourceRef } : {}),
          streams: s.streams,
          windowIst: s.windowIst,
          frequency: s.frequency,
          vehicle: s.vehicleReg,
          effectiveFrom: s.effectiveFrom.toISOString(),
          status: s.status,
        })),
      };
    });
  },

  async listWards(tenantId: string, activeOnly = false) {
    const wards = await runWithTenant(tenantId, (tx) =>
      masterDataRepository.listWards(tx, tenantId, activeOnly)
    );
    return wards.map((w) => ({
      id: w.id,
      code: w.code,
      name: w.name,
      zone: w.zone,
      status: w.status,
      areas: w.areas.map((a) => a.name),
      areaRecords: w.areas.map((a) => ({ id: a.id, name: a.name, status: a.status })),
    }));
  },

  async createWard(
    admin: AuthContext,
    input: { code: string; name: string; zone: string; areas: string[] },
    requestId?: string
  ) {
    const created = await runWithTenant(admin.tenantId, async (tx) => {
      const ward = await masterDataRepository.createWardWithAreas(tx, admin.tenantId, input);
      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: 'WARD_CREATED',
        targetEntity: ward.code,
        summary: `Added ${ward.code} (${ward.name}) under ${ward.zone} with ${ward.areas.length} area(s).`,
        requestId,
      });
      return ward;
    });

    return {
      id: created.id,
      code: created.code,
      name: created.name,
      zone: created.zone,
      status: created.status,
      areas: created.areas.map((a) => a.name),
    };
  },

  async updateWard(
    admin: AuthContext,
    wardId: string,
    input: { name?: string; zone?: string; status?: RecordStatus },
    requestId?: string
  ) {
    const updated = await runWithTenant(admin.tenantId, async (tx) => {
      const ward = await masterDataRepository.updateWard(tx, admin.tenantId, wardId, input);
      if (!ward) throw new NotFoundError('Ward not found');
      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: 'WARD_UPDATED',
        targetEntity: ward.code,
        summary: `Updated ward ${ward.code} (${ward.name}, status: ${ward.status}).`,
        requestId,
      });
      return ward;
    });

    return {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      zone: updated.zone,
      status: updated.status,
      areas: updated.areas.map((a) => a.name),
    };
  },

  async listCategories(tenantId: string, activeOnly = false) {
    return runWithTenant(tenantId, (tx) =>
      masterDataRepository.listWasteCategories(tx, tenantId, activeOnly)
    );
  },

  async createCategory(
    admin: AuthContext,
    input: { key: string; label: string; defaultWasteType: WasteType; description?: string },
    requestId?: string
  ) {
    return runWithTenant(admin.tenantId, async (tx) => {
      const cat = await masterDataRepository.createWasteCategory(tx, admin.tenantId, input);
      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: 'CATEGORY_CREATED',
        targetEntity: cat.key,
        summary: `Added waste category "${cat.label}" (${cat.defaultWasteType}).`,
        requestId,
      });
      return cat;
    });
  },

  async updateCategory(
    admin: AuthContext,
    categoryId: string,
    input: {
      label?: string;
      defaultWasteType?: WasteType;
      description?: string | null;
      status?: RecordStatus;
    },
    requestId?: string
  ) {
    return runWithTenant(admin.tenantId, async (tx) => {
      const cat = await masterDataRepository.updateWasteCategory(
        tx,
        admin.tenantId,
        categoryId,
        input
      );
      if (!cat) throw new NotFoundError('Waste category not found');
      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: 'CATEGORY_UPDATED',
        targetEntity: cat.key,
        summary: `Updated waste category "${cat.label}" (status: ${cat.status}).`,
        requestId,
      });
      return cat;
    });
  },

  async listVehicles(tenantId: string, activeOnly = false) {
    const vehicles = await runWithTenant(tenantId, (tx) =>
      masterDataRepository.listVehicles(tx, tenantId, activeOnly)
    );
    return vehicles.map(serializeVehicle);
  },

  async createVehicle(
    admin: AuthContext,
    input: { registration: string; type: string; zone: string },
    requestId?: string
  ) {
    const created = await runWithTenant(admin.tenantId, async (tx) => {
      const veh = await masterDataRepository.createVehicle(tx, admin.tenantId, input);
      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: 'VEHICLE_ADDED',
        targetEntity: veh.registration,
        summary: `Added ${veh.type} (${veh.registration}) in ${veh.zone}.`,
        requestId,
      });
      return veh;
    });
    return serializeVehicle(created);
  },

  async updateVehicleStatus(
    admin: AuthContext,
    vehicleId: string,
    rawStatus: string,
    requestId?: string
  ) {
    const nextStatus = normalizeVehicleStatusInput(rawStatus);
    const updated = await runWithTenant(admin.tenantId, async (tx) => {
      const veh = await masterDataRepository.updateVehicleStatus(
        tx,
        admin.tenantId,
        vehicleId,
        nextStatus
      );
      if (!veh) throw new NotFoundError('Vehicle not found');
      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: 'VEHICLE_STATUS_CHANGED',
        targetEntity: veh.registration,
        summary: `Vehicle ${veh.registration} marked ${nextStatus}.`,
        tone: nextStatus === 'MAINTENANCE' ? 'warning' : 'success',
        requestId,
      });
      return veh;
    });

    await notificationService.emitSafe({
      tenantId: admin.tenantId,
      recipientRole: 'ADMIN',
      title:
        nextStatus !== 'ACTIVE'
          ? `Critical Fleet Status: ${updated.registration} Offline`
          : `Fleet Restored: ${updated.registration} Active`,
      message:
        nextStatus !== 'ACTIVE'
          ? `${updated.type} (${updated.zone}) placed into ${nextStatus}. Scheduled pickups assigned to this truck require backup.`
          : `${updated.type} (${updated.zone}) returned to active ward duty.`,
      severity: nextStatus !== 'ACTIVE' ? 'critical' : 'success',
      category: 'SYSTEM_CRITICAL',
      actionRoute: 'admin-master',
      actionLabel: 'Fleet Status',
      relatedEntityId: updated.id,
    });

    return serializeVehicle(updated);
  },

  async listSchedules(tenantId: string, activeOnly = false) {
    const list = await runWithTenant(tenantId, (tx) =>
      masterDataRepository.listSchedules(tx, tenantId, activeOnly)
    );
    return list.map((s) => ({
      id: s.id,
      wardArea: s.wardArea,
      division: s.division,
      routeCode: s.routeCode,
      ...(!activeOnly ? { sourceRef: s.sourceRef } : {}),
      streams: s.streams,
      windowIst: s.windowIst,
      frequency: s.frequency,
      vehicle: s.vehicleReg,
      effectiveFrom: s.effectiveFrom.toISOString(),
      status: s.status,
    }));
  },

  async createSchedule(
    admin: AuthContext,
    input: {
      wardArea: string;
      division: string;
      routeCode: string;
      sourceRef: string;
      streams: string[];
      windowIst: string;
      frequency: string;
      vehicle: string;
      effectiveFrom?: string;
    },
    requestId?: string
  ) {
    const created = await runWithTenant(admin.tenantId, async (tx) => {
      const vehicle = await masterDataRepository.findVehicleByIdOrReg(tx, admin.tenantId, { vehicleReg: input.vehicle });
      if (!vehicle || vehicle.status !== 'ACTIVE') throw new NotFoundError('Choose an active collection vehicle');
      const sched = await masterDataRepository.createSchedule(tx, admin.tenantId, {
        wardArea: input.wardArea,
        division: input.division,
        routeCode: input.routeCode,
        sourceRef: input.sourceRef,
        streams: input.streams,
        windowIst: input.windowIst,
        frequency: input.frequency,
        vehicleReg: vehicle.registration,
        effectiveFrom: input.effectiveFrom ? new Date(input.effectiveFrom) : undefined,
      });
      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: 'SCHEDULE_CREATED',
        targetEntity: sched.wardArea,
        summary: `Added collection window ${sched.windowIst} IST with vehicle ${sched.vehicleReg}.`,
        requestId,
      });
      return sched;
    });

    return {
      id: created.id,
      wardArea: created.wardArea,
      division: created.division,
      routeCode: created.routeCode,
      sourceRef: created.sourceRef,
      streams: created.streams,
      windowIst: created.windowIst,
      frequency: created.frequency,
      vehicle: created.vehicleReg,
      effectiveFrom: created.effectiveFrom.toISOString(),
      status: created.status,
    };
  },

  async updateScheduleStatus(
    admin: AuthContext,
    scheduleId: string,
    status: RecordStatus,
    requestId?: string
  ) {
    const updated = await runWithTenant(admin.tenantId, async (tx) => {
      const sched = await masterDataRepository.updateScheduleStatus(
        tx,
        admin.tenantId,
        scheduleId,
        status
      );
      if (!sched) throw new NotFoundError('Schedule not found');
      await auditRepository.append(tx, {
        tenantId: admin.tenantId,
        actorId: admin.userId,
        actorLabel: `${admin.name} (${admin.role})`,
        action: 'SCHEDULE_UPDATED',
        targetEntity: sched.wardArea,
        summary: `Schedule for ${sched.wardArea} set to ${status}.`,
        tone: status === 'INACTIVE' ? 'warning' : 'success',
        requestId,
      });
      return sched;
    });

    await notificationService.emitSafe({
      tenantId: admin.tenantId,
      recipientRole: 'ADMIN',
      title:
        status === 'INACTIVE'
          ? `Schedule Suspended: ${updated.wardArea}`
          : `Schedule Restored: ${updated.wardArea}`,
      message:
        status === 'INACTIVE'
          ? `Morning collection window (${updated.windowIst} IST, Vehicle ${updated.vehicleReg}) has been suspended.`
          : `Collection window (${updated.windowIst} IST) is back online.`,
      severity: status === 'INACTIVE' ? 'critical' : 'success',
      category: 'SYSTEM_CRITICAL',
      actionRoute: 'admin-master',
      actionLabel: 'View Schedules',
      relatedEntityId: updated.id,
    });

    return {
      id: updated.id,
      wardArea: updated.wardArea,
      division: updated.division,
      routeCode: updated.routeCode,
      sourceRef: updated.sourceRef,
      streams: updated.streams,
      windowIst: updated.windowIst,
      frequency: updated.frequency,
      vehicle: updated.vehicleReg,
      effectiveFrom: updated.effectiveFrom.toISOString(),
      status: updated.status,
    };
  },
};
