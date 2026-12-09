import { WasteType } from '@prisma/client';
import { runWithTenant } from '../config/database';
import { formatIstTimestamp } from '../constants';
import { AuthContext } from '../middlewares/auth.middleware';
import { auditRepository } from '../repositories/audit.repository';
import { eventRepository } from '../repositories/event.repository';
import { masterDataRepository } from '../repositories/masterData.repository';
import { userRepository } from '../repositories/user.repository';
import { ConflictError, NotFoundError, UnprocessableError } from '../utils/errors';
import { generateUniqueReference } from '../utils/reference';

function serializeEvent(e: {
  id: string;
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
  assignedDriverId: string | null;
  assignedDriverName: string | null;
  notes: string | null;
  declineReason: string | null;
  status: string;
  createdAt: Date;
}) {
  return {
    id: e.id,
    reference: e.reference,
    citizenId: e.citizenId,
    citizenName: e.citizenName,
    citizenPhone: e.citizenPhone,
    eventName: e.eventName,
    eventDate: e.eventDate,
    timeWindow: e.timeWindow,
    guestScale: e.guestScale,
    wasteType: e.wasteType,
    ward: e.ward,
    areaAddress: e.areaAddress,
    assignedVehicleReg: e.assignedVehicleReg,
    assignedDriverId: e.assignedDriverId ?? undefined,
    assignedDriverName: e.assignedDriverName ?? undefined,
    notes: e.notes ?? undefined,
    declineReason: e.declineReason ?? undefined,
    status: e.status,
    createdAtIst: formatIstTimestamp(e.createdAt),
  };
}

export const eventService = {
  async list(auth: AuthContext) {
    const filter =
      auth.role === 'CITIZEN'
        ? { citizenId: auth.userId }
        : auth.role === 'DRIVER'
          ? { assignedDriverId: auth.userId }
          : {};
    const list = await runWithTenant(auth.tenantId, (tx) =>
      eventRepository.list(tx, auth.tenantId, filter)
    );
    return list.map(serializeEvent);
  },

  async create(
    auth: AuthContext,
    input: {
      eventName: string;
      eventDate: string;
      timeWindow: string;
      guestScale: string;
      wasteType: WasteType;
      ward: string;
      areaAddress: string;
      vehicleReg: string;
      notes?: string;
    },
    requestId?: string
  ) {
    const created = await runWithTenant(auth.tenantId, async (tx) => {
      const user = await userRepository.findById(tx, auth.tenantId, auth.userId);
      const drivers = await userRepository.findAll(tx, auth.tenantId, {
        role: 'DRIVER',
        status: 'ACTIVE',
      });
      const matchedDriver =
        drivers.find((d) => d.vehicleNumber === input.vehicleReg) || drivers[0];

      const reference = generateUniqueReference('EVT');
      const evt = await eventRepository.create(tx, {
        tenantId: auth.tenantId,
        reference,
        citizenId: auth.userId,
        citizenName: auth.name,
        citizenPhone: user?.phone || 'Not provided',
        eventName: input.eventName,
        eventDate: input.eventDate,
        timeWindow: input.timeWindow,
        guestScale: input.guestScale,
        wasteType: input.wasteType,
        ward: input.ward,
        areaAddress: input.areaAddress,
        assignedVehicleReg: input.vehicleReg,
        assignedDriverId: matchedDriver?.id ?? null,
        assignedDriverName: matchedDriver?.name ?? null,
        notes: input.notes ?? null,
      });

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'EVENT_VEHICLE_REQUESTED',
        targetEntity: reference,
        summary: `Event "${evt.eventName}" (${input.wasteType}) requested area vehicle ${input.vehicleReg} in ${input.ward}.`,
        requestId,
      });

      return evt;
    });

    return serializeEvent(created);
  },

  async approve(
    auth: AuthContext,
    eventId: string,
    input: { vehicleReg: string; driverId: string },
    requestId?: string
  ) {
    const updated = await runWithTenant(auth.tenantId, async (tx) => {
      const target = await eventRepository.findById(tx, auth.tenantId, eventId);
      if (!target) throw new NotFoundError('Event pickup request not found');

      if (target.status !== 'REQUESTED') {
        throw new UnprocessableError(`Cannot approve request in ${target.status} state`);
      }

      const driver = await userRepository.findById(tx, auth.tenantId, input.driverId);
      if (!driver || driver.role !== 'DRIVER' || driver.status !== 'ACTIVE') {
        throw new ConflictError('Selected driver is inactive or invalid');
      }

      const vehicle = await masterDataRepository.findVehicleByIdOrReg(tx, auth.tenantId, {
        vehicleReg: input.vehicleReg,
      });
      if (!vehicle || vehicle.status !== 'ACTIVE') {
        throw new ConflictError('Selected vehicle is unavailable or in maintenance');
      }

      const count = await eventRepository.updateStatusConditional(tx, {
        tenantId: auth.tenantId,
        eventId: target.id,
        allowedFromStatuses: ['REQUESTED'],
        data: {
          status: 'DISPATCH_APPROVED',
          assignedVehicleReg: vehicle.registration,
          assignedDriverId: driver.id,
          assignedDriverName: driver.name,
        },
      });
      if (count === 0) throw new ConflictError('Concurrent modification detected');

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'EVENT_VEHICLE_DISPATCHED',
        targetEntity: target.reference,
        summary: `Approved ${vehicle.registration} (${driver.name}) for "${target.eventName}" on ${target.eventDate}.`,
        tone: 'success',
        requestId,
      });

      return (await eventRepository.findById(tx, auth.tenantId, target.id))!;
    });

    return serializeEvent(updated);
  },

  async decline(auth: AuthContext, eventId: string, reason: string, requestId?: string) {
    const updated = await runWithTenant(auth.tenantId, async (tx) => {
      const target = await eventRepository.findById(tx, auth.tenantId, eventId);
      if (!target) throw new NotFoundError('Event pickup request not found');

      if (target.status !== 'REQUESTED') {
        throw new UnprocessableError(`Cannot decline request in ${target.status} state`);
      }

      const count = await eventRepository.updateStatusConditional(tx, {
        tenantId: auth.tenantId,
        eventId: target.id,
        allowedFromStatuses: ['REQUESTED'],
        data: { status: 'DECLINED', declineReason: reason },
      });
      if (count === 0) throw new ConflictError('Concurrent modification detected');

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'EVENT_VEHICLE_DECLINED',
        targetEntity: target.reference,
        summary: reason,
        reason,
        tone: 'error',
        requestId,
      });

      return (await eventRepository.findById(tx, auth.tenantId, target.id))!;
    });

    return serializeEvent(updated);
  },

  async complete(auth: AuthContext, eventId: string, requestId?: string) {
    const updated = await runWithTenant(auth.tenantId, async (tx) => {
      const target = await eventRepository.findById(tx, auth.tenantId, eventId);
      if (!target) throw new NotFoundError('Event pickup request not found');

      if (auth.role === 'DRIVER' && target.assignedDriverId !== auth.userId) {
        throw new NotFoundError('Event pickup request not found');
      }

      if (target.status !== 'DISPATCH_APPROVED') {
        throw new UnprocessableError(`Cannot complete request in ${target.status} state`);
      }

      const count = await eventRepository.updateStatusConditional(tx, {
        tenantId: auth.tenantId,
        eventId: target.id,
        allowedFromStatuses: ['DISPATCH_APPROVED'],
        data: { status: 'COMPLETED' },
      });
      if (count === 0) throw new ConflictError('Concurrent modification detected');

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'EVENT_VEHICLE_COMPLETED',
        targetEntity: target.reference,
        summary: `Event waste collected from ${target.areaAddress} using ${target.assignedVehicleReg}.`,
        tone: 'success',
        requestId,
      });

      return (await eventRepository.findById(tx, auth.tenantId, target.id))!;
    });

    return serializeEvent(updated);
  },
};
