import api from './client';
import { ScheduledVehicleRoute, VehicleRouteStop } from '../types';

interface ApiStop {
  id: string;
  stopOrder: number;
  stopName: string;
  landmark: string;
  scheduledTimeIst: string;
  etaTimeIst: string;
  coords: string;
  lat: number;
  lng: number;
  qrStopCode: string;
  visitedAtIst?: string;
  visitedByDriver?: string;
}

export interface ApiRoute {
  id: string;
  routeCode: string;
  wardArea: string;
  wardName: string;
  windowIst: string;
  frequency: string;
  vehicleReg: string;
  vehicleType: string;
  driverName: string;
  driverPhone: string;
  wasteType: string;
  currentStopIndex: number;
  currentLat: number;
  currentLng: number;
  etaMinutesToNext: number;
  delayMinutes: number;
  speedKmh: number;
  liveGpsActive: boolean;
  gpsReportedAt?: string | null;
  lastPingIst: string;
  stops: ApiStop[];
}

function mapStop(s: ApiStop): VehicleRouteStop {
  return {
    id: s.id,
    stopName: s.stopName,
    landmark: s.landmark,
    scheduledTimeIst: s.scheduledTimeIst,
    etaTimeIst: s.etaTimeIst,
    coords: s.coords,
    lat: s.lat,
    lng: s.lng,
    qrStopCode: s.qrStopCode,
    visitedAtIst: s.visitedAtIst,
    visitedByDriver: s.visitedByDriver,
  };
}

export function mapRoute(r: ApiRoute): ScheduledVehicleRoute {
  return {
    id: r.id,
    routeCode: r.routeCode,
    wardArea: r.wardArea,
    wardName: r.wardName,
    windowIst: r.windowIst,
    frequency: r.frequency,
    vehicleReg: r.vehicleReg,
    vehicleType: r.vehicleType,
    driverName: r.driverName,
    driverPhone: r.driverPhone,
    wasteType: r.wasteType,
    currentStopIndex: r.currentStopIndex,
    currentLat: r.currentLat,
    currentLng: r.currentLng,
    etaMinutesToNext: r.etaMinutesToNext,
    delayMinutes: r.delayMinutes,
    speedKmh: r.speedKmh,
    liveGpsActive: r.liveGpsActive,
    gpsReportedAt: r.gpsReportedAt,
    lastPingIst: r.lastPingIst,
    stops: (r.stops ?? []).sort((a, b) => a.stopOrder - b.stopOrder).map(mapStop),
  };
}

export async function listRoutesApi(): Promise<ScheduledVehicleRoute[]> {
  return (await getRouteSnapshot()).routes;
}

export async function getRouteSnapshot() {
  const { data } = await api.get('/routes');
  return {
    routes: (data.data.routes as ApiRoute[]).map(mapRoute),
    pinnedStopsByRoute: data.data.pinnedStopsByRoute as Record<string, string>,
  };
}

export async function pinStopApi(routeId: string, stopId: string): Promise<void> {
  await api.post(`/routes/${routeId}/pin`, { stopId });
}

export async function updateGpsApi(
  routeId: string,
  lat: number,
  lng: number
): Promise<ScheduledVehicleRoute> {
  const { data } = await api.post(`/routes/${routeId}/gps`, { lat, lng });
  return mapRoute(data.data.route);
}
