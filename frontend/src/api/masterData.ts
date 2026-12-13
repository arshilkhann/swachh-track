import api from './client';
import { WardRecord, VehicleRecord, CollectionSchedule, ScheduleInput } from '../types';

export interface ApiWard {
  id: string;
  code: string;
  name: string;
  zone: string;
  status: string;
  areas: string[];
}

export interface ApiVehicle {
  id: string;
  registration: string;
  type: string;
  zone: string;
  status: string;
}

export interface ApiSchedule {
  division?: string | null;
  routeCode?: string | null;
  sourceRef?: string | null;
  streams?: string[];
  id: string;
  wardArea: string;
  windowIst: string;
  frequency: string;
  vehicle: string;
  status: string;
}

export interface ApiCategory {
  id: string;
  key: string;
  label: string;
  defaultWasteType: string;
  status: string;
}

export interface BootstrapData {
  wards: ApiWard[];
  wasteCategories: ApiCategory[];
  vehicles: ApiVehicle[];
  schedules: ApiSchedule[];
}

function mapWard(w: ApiWard): WardRecord {
  return {
    id: w.id,
    code: w.code,
    name: w.name,
    zone: w.zone,
    status: w.status as 'ACTIVE' | 'INACTIVE',
    areas: w.areas,
  };
}

function mapVehicle(v: ApiVehicle): VehicleRecord {
  return {
    id: v.id,
    registration: v.registration,
    type: v.type,
    zone: v.zone,
    status: v.status as VehicleRecord['status'],
  };
}

function mapSchedule(s: ApiSchedule): CollectionSchedule {
  return {
    id: s.id,
    wardArea: s.wardArea,
    division: s.division ?? null,
    routeCode: s.routeCode ?? null,
    sourceRef: s.sourceRef,
    streams: s.streams ?? [],
    windowIst: s.windowIst,
    frequency: s.frequency,
    vehicle: s.vehicle,
    status: s.status as 'ACTIVE' | 'INACTIVE',
  };
}

export async function fetchBootstrapApi(activeOnly = true): Promise<{
  wards: WardRecord[];
  vehicles: VehicleRecord[];
  schedules: CollectionSchedule[];
  wasteCategories: ApiCategory[];
}> {
  const { data } = await api.get('/master/bootstrap', { params: { activeOnly: String(activeOnly) } });
  const d: BootstrapData = data.data;
  return {
    wards: (d.wards ?? []).map(mapWard),
    vehicles: (d.vehicles ?? []).map(mapVehicle),
    schedules: (d.schedules ?? []).map(mapSchedule),
    wasteCategories: d.wasteCategories ?? [],
  };
}

export async function listWardsApi(): Promise<WardRecord[]> {
  const { data } = await api.get('/master/wards');
  return (data.data.wards as ApiWard[]).map(mapWard);
}

export async function listVehiclesApi(): Promise<VehicleRecord[]> {
  const { data } = await api.get('/master/vehicles');
  return (data.data.vehicles as ApiVehicle[]).map(mapVehicle);
}

export async function listSchedulesApi(): Promise<CollectionSchedule[]> {
  const { data } = await api.get('/master/schedules');
  return (data.data.schedules as ApiSchedule[]).map(mapSchedule);
}

// ── Admin mutations ────────────────────────────────────────────────────────────

export async function adminCreateWardApi(input: {
  code: string;
  name: string;
  zone: string;
  areas: string[];
}): Promise<WardRecord> {
  const { data } = await api.post('/admin/wards', input);
  return mapWard(data.data.ward);
}

export async function adminCreateVehicleApi(input: {
  registration: string;
  type: string;
  zone: string;
}): Promise<VehicleRecord> {
  const { data } = await api.post('/admin/vehicles', input);
  return mapVehicle(data.data.vehicle);
}

export async function adminUpdateVehicleStatusApi(
  vehicleId: string,
  status: 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE'
): Promise<VehicleRecord> {
  const { data } = await api.patch(`/admin/vehicles/${vehicleId}/status`, { status });
  return mapVehicle(data.data.vehicle);
}

export async function adminCreateScheduleApi(input: ScheduleInput): Promise<CollectionSchedule> {
  const { data } = await api.post('/admin/schedules', input);
  return mapSchedule(data.data.schedule);
}

export async function adminUpdateScheduleStatusApi(
  scheduleId: string,
  status: 'ACTIVE' | 'INACTIVE'
): Promise<CollectionSchedule> {
  const { data } = await api.patch(`/admin/schedules/${scheduleId}/status`, { status });
  return mapSchedule(data.data.schedule);
}
