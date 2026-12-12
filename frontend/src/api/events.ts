import api from './client';
import { EventPickupRequest, WasteType } from '../types';

interface ApiEvent {
  id: string;
  reference: string;
  citizenId: string;
  citizenName: string;
  citizenPhone: string;
  eventName: string;
  eventDate: string;
  timeWindow: string;
  guestScale: string;
  wasteType: string;
  ward: string;
  areaAddress: string;
  assignedVehicleReg: string;
  assignedDriverId?: string;
  assignedDriverName?: string;
  notes?: string;
  declineReason?: string;
  status: string;
  createdAt: string;
}

function toIst(isoStr: string): string {
  try {
    const d = new Date(isoStr);
    const ist = new Date(d.getTime() + (5.5 * 60 * 60 * 1000) - d.getTimezoneOffset() * 60000);
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const hh = String(ist.getUTCHours()).padStart(2,'0');
    const mm = String(ist.getUTCMinutes()).padStart(2,'0');
    return `${String(ist.getUTCDate()).padStart(2,'0')} ${months[ist.getUTCMonth()]} ${ist.getUTCFullYear()}, ${hh}:${mm} IST`;
  } catch {
    return isoStr;
  }
}

function mapEvent(e: ApiEvent): EventPickupRequest {
  return {
    id: e.id,
    reference: e.reference,
    citizenId: e.citizenId,
    citizenName: e.citizenName,
    citizenPhone: e.citizenPhone,
    eventName: e.eventName,
    eventDate: e.eventDate,
    timeWindow: e.timeWindow,
    guestScale: e.guestScale as EventPickupRequest['guestScale'],
    wasteType: e.wasteType as WasteType,
    ward: e.ward,
    areaAddress: e.areaAddress,
    assignedVehicleReg: e.assignedVehicleReg,
    assignedDriverId: e.assignedDriverId,
    assignedDriverName: e.assignedDriverName,
    notes: e.notes,
    declineReason: e.declineReason,
    status: e.status as EventPickupRequest['status'],
    createdAtIst: toIst(e.createdAt),
  };
}

export async function listEventsApi(): Promise<EventPickupRequest[]> {
  const { data } = await api.get('/events');
  return (data.data.events as ApiEvent[]).map(mapEvent);
}

export async function createEventApi(input: {
  eventName: string;
  eventDate: string;
  timeWindow: string;
  guestScale: string;
  wasteType: string;
  ward: string;
  areaAddress: string;
  assignedVehicleReg: string;
  notes?: string;
}): Promise<EventPickupRequest> {
  const { data } = await api.post('/events', input);
  return mapEvent(data.data.event);
}

export async function approveEventApi(
  eventId: string,
  input: { assignedVehicleReg: string; assignedDriverId?: string }
): Promise<EventPickupRequest> {
  const { data } = await api.post(`/events/${eventId}/approve`, input);
  return mapEvent(data.data.event);
}

export async function declineEventApi(
  eventId: string,
  reason: string
): Promise<EventPickupRequest> {
  const { data } = await api.post(`/events/${eventId}/decline`, { reason });
  return mapEvent(data.data.event);
}

export async function completeEventApi(eventId: string): Promise<EventPickupRequest> {
  const { data } = await api.post(`/events/${eventId}/complete`);
  return mapEvent(data.data.event);
}
