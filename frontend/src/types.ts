export type Language = 'en' | 'hi' | 'mr';

export type UserRole = 'CITIZEN' | 'DRIVER' | 'SUPERVISOR' | 'ADMIN';

export type ComplaintStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'PENDING_VERIFICATION'
  | 'RESOLVED'
  | 'REJECTED';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export type WasteCategoryKey = 'overflow' | 'missed' | 'dumping' | 'drain' | 'animal' | 'debris' | 'other';

export type WasteType =
  | 'WET'
  | 'DRY'
  | 'E_WASTE'
  | 'HOSPITAL'
  | 'GREEN'
  | 'CD_WASTE';

export type ScreenRoute =
  | 'landing'
  | 'auth'
  | 'citizen-dashboard'
  | 'citizen-submit'
  | 'citizen-complaints'
  | 'citizen-detail'
  | 'citizen-track'
  | 'citizen-event-pickup'
  | 'citizen-hotspots'
  | 'citizen-awareness'
  | 'driver-tasks'
  | 'driver-detail'
  | 'driver-scan'
  | 'supervisor-dashboard'
  | 'supervisor-queue'
  | 'supervisor-review'
  | 'supervisor-verify'
  | 'supervisor-hotspots'
  | 'admin-master'
  | 'admin-reports'
  | 'admin-audit'
  | 'admin-hotspots';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: UserRole;
  scope: string;
  driverCode?: string;
  vehicleNumber?: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface WardRecord {
  id: string;
  code: string;
  name: string;
  zone: string;
  areas: string[];
  status: 'ACTIVE' | 'INACTIVE';
}

export interface VehicleRecord {
  id: string;
  registration: string;
  type: string;
  zone: string;
  status: 'Active' | 'Maintenance' | 'Inactive';
}

export const NMC_DIVISIONS = ['Nashik East', 'Nashik West', 'Nashik Road', 'Satpur', 'Cidco', 'Panchavati'] as const;
export const COLLECTION_STREAMS = ['Wet', 'Dry', 'Sanitary', 'Special-care'] as const;

export interface ScheduleInput {
  wardArea: string;
  division: string;
  routeCode: string;
  sourceRef: string;
  streams: string[];
  windowIst: string;
  frequency: string;
  vehicle: string;
  effectiveFrom?: string;
}

export interface CollectionSchedule {
  division: string | null;
  routeCode: string | null;
  sourceRef?: string | null;
  streams: string[];
  id: string;
  wardArea: string;
  windowIst: string;
  frequency: string;
  vehicle: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface TimelineEntry {
  id: string;
  statusLabel: string;
  tone: 'success' | 'primary' | 'secondary' | 'outline' | 'warning' | 'error';
  description: string;
  timestampIst: string;
}

export interface CitizenFeedback {
  rating: 'satisfied' | 'neutral' | 'unsatisfied';
  comment: string;
  submittedAtIst: string;
}

export interface ComplaintRecord {
  id: string;
  reference: string;
  citizenId: string;
  citizenName: string;
  categoryKey: WasteCategoryKey;
  categoryLabel: string;
  wasteType: WasteType;
  title: string;
  description: string;
  ward: string;
  area: string;
  zone: string;
  latitude?: string;
  longitude?: string;
  submittedAtIst: string;
  submittedDateShort: string;
  priority: PriorityLevel;
  status: ComplaintStatus;
  beforePhotoUrl: string;
  beforePhotoName: string;
  beforePhotoMeta: string;
  afterPhotoUrl?: string;
  afterPhotoName?: string;
  afterPhotoMeta?: string;
  assignedDriverId?: string;
  assignedDriverName?: string;
  assignedVehicle?: string;
  internalNotes?: string;
  driverCompletionNote?: string;
  blockerNote?: string;
  returnReason?: string;
  rejectionReason?: string;
  timeline: TimelineEntry[];
  feedback?: CitizenFeedback;
}

export interface AuditLogEntry {
  id: string;
  timestampIst: string;
  actor: string;
  action: string;
  targetEntity: string;
  summary: string;
  tone?: 'default' | 'error' | 'success' | 'warning';
}

export interface VehicleRouteStop {
  id: string;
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

export interface ScheduledVehicleRoute {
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
  lastPingIst: string;
  liveGpsActive?: boolean;
  gpsReportedAt?: string | null;
  stops: VehicleRouteStop[];
}

export type EventPickupStatus = 'REQUESTED' | 'DISPATCH_APPROVED' | 'COMPLETED' | 'DECLINED';

export interface EventPickupRequest {
  id: string;
  reference: string;
  citizenId: string;
  citizenName: string;
  citizenPhone: string;
  eventName: string;
  eventDate: string;
  timeWindow: string;
  guestScale: 'Small (< 50 guests)' | 'Medium (50–200 guests)' | 'Large (200+ guests)';
  wasteType: WasteType;
  ward: string;
  areaAddress: string;
  assignedVehicleReg: string;
  assignedDriverId?: string;
  assignedDriverName?: string;
  notes?: string;
  declineReason?: string;
  status: EventPickupStatus;
  createdAtIst: string;
}

export type NotificationSeverity = 'info' | 'warning' | 'critical' | 'success';

export type NotificationCategory =
  | 'VEHICLE_NEARBY'
  | 'SYSTEM_CRITICAL'
  | 'COMPLAINT_UPDATE'
  | 'EVENT_DISPATCH';

export interface AppNotification {
  id: string;
  recipientRole: UserRole;
  recipientUserId?: string;
  title: string;
  message: string;
  severity: NotificationSeverity;
  category: NotificationCategory;
  timestampIst: string;
  read: boolean;
  actionRoute?: ScreenRoute;
  actionLabel?: string;
  relatedEntityId?: string;
}

export type HotspotSeverity = 'Critical' | 'High' | 'Moderate';

export interface GarbageHotspot {
  id: string;
  area: string;
  ward: string;
  latitude: number;
  longitude: number;
  complaintCount: number;
  activeCount: number;
  severity: HotspotSeverity;
  dominantWasteType: WasteType;
  lastReportedIst: string;
  complaintRefs: string[];
  radiusMeters: number;
}
