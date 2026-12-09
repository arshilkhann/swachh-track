import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  SEED_AUDIT_LOGS,
  SEED_COMPLAINTS,
  SEED_EVENT_REQUESTS,
  SEED_NOTIFICATIONS,
  SEED_SCHEDULES,
  SEED_USERS,
  SEED_VEHICLES,
  SEED_VEHICLE_ROUTES,
  SEED_WARDS,
  normalizeWasteType,
} from '../data/seedData';
import { TRANSLATIONS } from '../i18n/translations';
import {
  AppNotification,
  AuditLogEntry,
  CitizenFeedback,
  CollectionSchedule,
  ComplaintRecord,
  EventPickupRequest,
  GarbageHotspot,
  Language,
  PriorityLevel,
  ScheduledVehicleRoute,
  ScreenRoute,
  UserAccount,
  UserRole,
  VehicleRecord,
  WardRecord,
  WasteCategoryKey,
  WasteType,
} from '../types';
import { detectGarbageHotspots, haversineDistanceKm } from '../utils/geo';
import { maskMobileNumber } from '../utils/masking';
import { extractQrStopCode } from '../utils/qrHelper';

const STORAGE_KEY = 'swachh_track_state_v1';

interface PersistedState {
  lang: Language;
  currentUserId: string | null;
  users: UserAccount[];
  wards: WardRecord[];
  vehicles: VehicleRecord[];
  schedules: CollectionSchedule[];
  vehicleRoutes: ScheduledVehicleRoute[];
  pinnedStopsByRoute: Record<string, string>;
  eventRequests: EventPickupRequest[];
  complaints: ComplaintRecord[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
}

const DEFAULT_PINNED_STOPS: Record<string, string> = {
  'rt-ward04': 'st-04-4',
  'rt-ward07': 'st-07-4',
  'rt-ward12': 'st-12-3',
};

function formatIstNow(withSeconds = false): string {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60 * 1000;
  const ist = new Date(utcMs + istOffsetMs);
  const dd = String(ist.getDate()).padStart(2, '0');
  const mmm = months[ist.getMonth()];
  const yyyy = ist.getFullYear();
  const hh = String(ist.getHours()).padStart(2, '0');
  const min = String(ist.getMinutes()).padStart(2, '0');
  const sec = String(ist.getSeconds()).padStart(2, '0');
  return withSeconds
    ? `${dd} ${mmm} ${yyyy}, ${hh}:${min}:${sec}`
    : `${dd} ${mmm} ${yyyy}, ${hh}:${min} IST`;
}

function formatIstDateShort(): string {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60 * 1000;
  const ist = new Date(utcMs + istOffsetMs);
  return `${String(ist.getDate()).padStart(2, '0')} ${months[ist.getMonth()]} ${ist.getFullYear()}`;
}

function formatIstTimeOnly(): string {
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60 * 1000;
  const ist = new Date(utcMs + istOffsetMs);
  const hh = String(ist.getHours()).padStart(2, '0');
  const min = String(ist.getMinutes()).padStart(2, '0');
  return `${hh}:${min} IST`;
}

function mergeSeedVehicleRoutes(routes?: ScheduledVehicleRoute[]): ScheduledVehicleRoute[] {
  if (!Array.isArray(routes) || routes.length === 0) {
    return SEED_VEHICLE_ROUTES;
  }
  return routes.map((route) => {
    const seedRoute = SEED_VEHICLE_ROUTES.find((sr) => sr.id === route.id);
    if (!seedRoute) return route;
    return {
      ...route,
      currentLat: route.currentLat ?? seedRoute.currentLat,
      currentLng: route.currentLng ?? seedRoute.currentLng,
      liveGpsActive: route.liveGpsActive ?? seedRoute.liveGpsActive,
      stops: route.stops.map((stop) => {
        const seedStop = seedRoute.stops.find((ss) => ss.id === stop.id);
        if (!seedStop) return stop;
        return {
          ...stop,
          lat: stop.lat ?? seedStop.lat,
          lng: stop.lng ?? seedStop.lng,
          qrStopCode: stop.qrStopCode ?? seedStop.qrStopCode,
          visitedAtIst: stop.visitedAtIst ?? (stop.qrStopCode ? undefined : seedStop.visitedAtIst),
          visitedByDriver:
            stop.visitedByDriver ?? (stop.qrStopCode ? undefined : seedStop.visitedByDriver),
        };
      }),
    };
  });
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && Array.isArray(parsed.complaints) && Array.isArray(parsed.users)) {
        return {
          lang: parsed.lang ?? 'en',
          currentUserId: parsed.currentUserId ?? null,
          users: parsed.users,
          wards: parsed.wards ?? SEED_WARDS,
          vehicles: parsed.vehicles ?? SEED_VEHICLES,
          schedules: parsed.schedules ?? SEED_SCHEDULES,
          vehicleRoutes: mergeSeedVehicleRoutes(parsed.vehicleRoutes),
          pinnedStopsByRoute: parsed.pinnedStopsByRoute ?? DEFAULT_PINNED_STOPS,
          eventRequests: Array.isArray(parsed.eventRequests)
            ? parsed.eventRequests.map((r) => ({
                ...r,
                wasteType: normalizeWasteType(r.wasteType),
              }))
            : SEED_EVENT_REQUESTS,
          complaints: parsed.complaints.map((c) => ({
            ...c,
            wasteType: normalizeWasteType(c.wasteType),
          })),
          auditLogs: parsed.auditLogs ?? SEED_AUDIT_LOGS,
          notifications: Array.isArray(parsed.notifications)
            ? parsed.notifications
            : SEED_NOTIFICATIONS,
        };
      }
    }
  } catch {
    // Ignore storage read errors and fall back to seed data
  }
  return {
    lang: 'en',
    currentUserId: null,
    users: SEED_USERS,
    wards: SEED_WARDS,
    vehicles: SEED_VEHICLES,
    schedules: SEED_SCHEDULES,
    vehicleRoutes: SEED_VEHICLE_ROUTES,
    pinnedStopsByRoute: DEFAULT_PINNED_STOPS,
    eventRequests: SEED_EVENT_REQUESTS,
    complaints: SEED_COMPLAINTS,
    auditLogs: SEED_AUDIT_LOGS,
    notifications: SEED_NOTIFICATIONS,
  };
}

interface SubmitComplaintInput {
  categoryKey: WasteCategoryKey;
  categoryLabel: string;
  wasteType: WasteType;
  title: string;
  description: string;
  ward: string;
  area: string;
  latitude?: string;
  longitude?: string;
  beforePhotoUrl: string;
  beforePhotoName: string;
  beforePhotoMeta: string;
}

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
  route: ScreenRoute;
  authInitialMode: 'signin' | 'register';
  selectedComplaintId: string;
  navigate: (route: ScreenRoute, options?: { complaintId?: string; authMode?: 'signin' | 'register' }) => void;
  currentUser: UserAccount | null;
  users: UserAccount[];
  wards: WardRecord[];
  vehicles: VehicleRecord[];
  schedules: CollectionSchedule[];
  vehicleRoutes: ScheduledVehicleRoute[];
  pinnedStopsByRoute: Record<string, string>;
  eventRequests: EventPickupRequest[];
  complaints: ComplaintRecord[];
  detectedHotspots: GarbageHotspot[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
  activeToast: AppNotification | null;
  dismissToast: () => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsReadForRole: (role: UserRole) => void;
  clearNotificationsForRole: (role: UserRole) => void;
  pinStopForRoute: (routeId: string, stopId: string) => void;
  login: (email: string, password: string) => { ok: boolean; error?: string };
  registerCitizen: (input: { name: string; email: string; phone: string; password: string }) => { ok: boolean; error?: string };
  updateProfile: (input: {
    name: string;
    phone: string;
    scope?: string;
    password?: string;
  }) => { ok: boolean; error?: string };
  enterPortalAsRole: (role: UserRole, targetRoute?: ScreenRoute) => void;
  logout: () => void;
  advanceVehicleStop: (routeId: string) => void;
  updateVehicleLiveCoords: (routeId: string, lat: number, lng: number) => void;
  resetVehicleRoute: (routeId: string) => void;
  scanRouteStopQr: (qrCode: string) => {
    ok: boolean;
    message: string;
    routeCode?: string;
    stopName?: string;
    visitedAtIst?: string;
  };
  getAreaVehicleForWard: (wardLabel: string) => {
    vehicleReg: string;
    vehicleType: string;
    driverId: string;
    driverName: string;
  };
  requestEventVehicle: (input: {
    eventName: string;
    eventDate: string;
    timeWindow: string;
    guestScale: EventPickupRequest['guestScale'];
    wasteType: WasteType;
    ward: string;
    areaAddress: string;
    vehicleReg: string;
    notes?: string;
  }) => EventPickupRequest;
  approveEventVehicle: (eventId: string, vehicleReg: string, driverId: string) => void;
  declineEventVehicle: (eventId: string, reason: string) => void;
  completeEventVehicle: (eventId: string) => void;
  submitComplaint: (input: SubmitComplaintInput) => ComplaintRecord;
  deleteCitizenComplaint: (complaintId: string) => boolean;
  assignComplaint: (complaintId: string, input: { priority: PriorityLevel; driverId: string; vehicleReg: string }) => void;
  rejectComplaint: (complaintId: string, reason: string) => void;
  startDriverTask: (complaintId: string) => void;
  submitDriverEvidence: (complaintId: string, input: { photoUrl: string; photoName: string; photoMeta: string; note: string }) => void;
  reportDriverBlocker: (complaintId: string, reason: string) => void;
  approveVerification: (complaintId: string) => void;
  returnVerification: (complaintId: string, reason: string) => void;
  submitCitizenFeedback: (complaintId: string, feedback: Omit<CitizenFeedback, 'submittedAtIst'>) => void;
  addStaffUser: (input: { name: string; email: string; role: UserRole; scope: string; vehicleNumber?: string }) => void;
  updateUserRole: (userId: string, role: UserRole, scope: string) => void;
  toggleUserStatus: (userId: string) => void;
  addWard: (input: { code: string; name: string; zone: string; areas: string[] }) => void;
  addVehicle: (input: { registration: string; type: string; zone: string }) => void;
  toggleVehicleStatus: (vehicleId: string) => void;
  addSchedule: (input: { wardArea: string; windowIst: string; frequency: string; vehicle: string }) => void;
  toggleScheduleStatus: (scheduleId: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [route, setRoute] = useState<ScreenRoute>('landing');
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'register'>('signin');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string>('cmp-04182');
  const [activeToast, setActiveToast] = useState<AppNotification | null>(null);

  useEffect(() => {
    document.documentElement.lang = state.lang;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!activeToast) return;
    const timer = window.setTimeout(() => {
      setActiveToast(null);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [activeToast]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) || null,
    [state.users, state.currentUserId]
  );

  const detectedHotspots = useMemo(
    () => detectGarbageHotspots(state.complaints),
    [state.complaints]
  );

  const dismissToast = () => setActiveToast(null);

  const buildNotification = (
    input: Omit<AppNotification, 'id' | 'timestampIst' | 'read'>
  ): AppNotification => ({
    ...input,
    id: `ntf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestampIst: formatIstTimeOnly(),
    read: false,
  });

  const maybeShowToast = (notif: AppNotification) => {
    setActiveToast(notif);
  };

  const markNotificationRead = (notificationId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    }));
  };

  const markAllNotificationsReadForRole = (role: UserRole) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.recipientRole === role ? { ...n, read: true } : n
      ),
    }));
  };

  const clearNotificationsForRole = (role: UserRole) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.recipientRole !== role),
    }));
  };

  const pinStopForRoute = (routeId: string, stopId: string) => {
    const matchedRoute = state.vehicleRoutes.find((r) => r.id === routeId);
    let immediateNotif: AppNotification | null = null;
    if (matchedRoute) {
      const stopIdx = matchedRoute.stops.findIndex((s) => s.id === stopId);
      const stopsAway = stopIdx - matchedRoute.currentStopIndex;
      const targetStop = matchedRoute.stops[stopIdx];
      if (targetStop && stopsAway === 1) {
        immediateNotif = buildNotification({
          recipientRole: 'CITIZEN',
          title: `Collection Van Approaching ${targetStop.stopName}`,
          message: `${matchedRoute.vehicleReg} (${matchedRoute.routeCode}) is 1 stop away from your pinned stop (ETA ${matchedRoute.etaMinutesToNext} min).`,
          severity: 'warning',
          category: 'VEHICLE_NEARBY',
          actionRoute: 'citizen-track',
          actionLabel: 'Track Live Van',
          relatedEntityId: matchedRoute.id,
        });
      } else if (targetStop && stopsAway === 0) {
        immediateNotif = buildNotification({
          recipientRole: 'CITIZEN',
          title: `Collection Vehicle at ${targetStop.stopName}!`,
          message: `${matchedRoute.vehicleReg} (${matchedRoute.routeCode}) is currently serving your pinned stop.`,
          severity: 'success',
          category: 'VEHICLE_NEARBY',
          actionRoute: 'citizen-track',
          actionLabel: 'View Stop',
          relatedEntityId: matchedRoute.id,
        });
      }
    }

    setState((prev) => ({
      ...prev,
      pinnedStopsByRoute: {
        ...prev.pinnedStopsByRoute,
        [routeId]: stopId,
      },
      notifications: immediateNotif
        ? [immediateNotif, ...prev.notifications].slice(0, 40)
        : prev.notifications,
    }));
    if (immediateNotif) {
      maybeShowToast(immediateNotif);
    }
  };

  const setLang = (lang: Language) => {
    setState((prev) => ({ ...prev, lang }));
  };

  const t = (key: string): string => {
    return TRANSLATIONS[state.lang]?.[key] ?? TRANSLATIONS.en[key] ?? key;
  };

  const navigate = (
    nextRoute: ScreenRoute,
    options?: { complaintId?: string; authMode?: 'signin' | 'register' }
  ) => {
    if (options?.complaintId) {
      setSelectedComplaintId(options.complaintId);
    }
    if (options?.authMode) {
      setAuthInitialMode(options.authMode);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const defaultRouteForRole = (role: UserRole): ScreenRoute => {
    switch (role) {
      case 'CITIZEN':
        return 'citizen-dashboard';
      case 'DRIVER':
        return 'driver-tasks';
      case 'SUPERVISOR':
        return 'supervisor-dashboard';
      case 'ADMIN':
        return 'admin-master';
    }
  };

  const enterPortalAsRole = (role: UserRole, targetRoute?: ScreenRoute) => {
    const matched = state.users.find((u) => u.role === role && u.status === 'ACTIVE') || state.users[0];
    setState((prev) => ({ ...prev, currentUserId: matched.id }));
    navigate(targetRoute ?? defaultRouteForRole(role));
  };

  const login = (email: string, password: string): { ok: boolean; error?: string } => {
    const cleanEmail = email.trim().toLowerCase();
    const user = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user || !password.trim()) {
      return { ok: false, error: 'Invalid email or password' };
    }
    if (user.status !== 'ACTIVE') {
      return { ok: false, error: 'This account is currently inactive. Contact Municipal Admin.' };
    }
    setState((prev) => ({ ...prev, currentUserId: user.id }));
    navigate(defaultRouteForRole(user.role));
    return { ok: true };
  };

  const registerCitizen = (input: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }): { ok: boolean; error?: string } => {
    const cleanEmail = input.email.trim().toLowerCase();
    if (!input.name.trim() || !cleanEmail || !input.phone.trim() || input.password.length < 8) {
      return { ok: false, error: 'Please complete all fields (minimum 8-character password).' };
    }
    if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    const newUser: UserAccount = {
      id: `usr-cit-${Date.now()}`,
      name: input.name.trim(),
      email: cleanEmail,
      phone: input.phone.trim(),
      password: input.password,
      role: 'CITIZEN',
      scope: 'Ward 04 · Ramkund Gate',
      status: 'ACTIVE',
    };
    const maskedPhone = maskMobileNumber(newUser.phone);
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${newUser.name} (CITIZEN)`,
      action: 'CITIZEN_REGISTERED',
      targetEntity: newUser.email,
      summary: `New citizen account created via self-registration (${maskedPhone}).`,
    };
    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      currentUserId: newUser.id,
      auditLogs: [log, ...prev.auditLogs],
    }));
    navigate('citizen-dashboard');
    return { ok: true };
  };

  const updateProfile = (input: {
    name: string;
    phone: string;
    scope?: string;
    password?: string;
  }): { ok: boolean; error?: string } => {
    if (!currentUser) {
      return { ok: false, error: 'No active user session.' };
    }
    const cleanName = input.name.trim();
    const cleanPhone = input.phone.trim();
    const cleanScope = input.scope?.trim() || currentUser.scope;
    const cleanPassword = input.password?.trim() || '';

    if (cleanName.length < 2) {
      return { ok: false, error: 'Please enter your full name (minimum 2 characters).' };
    }
    if (cleanPhone && cleanPhone.replace(/\D/g, '').length < 10) {
      return { ok: false, error: 'Please enter a valid 10-digit mobile number.' };
    }
    if (cleanPassword && cleanPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters.' };
    }

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${cleanName} (${currentUser.role})`,
      action: 'PROFILE_UPDATED',
      targetEntity: currentUser.email,
      summary: `Updated profile details (${cleanScope}${cleanPhone ? `, ${maskMobileNumber(cleanPhone)}` : ''}).`,
    };

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              name: cleanName,
              phone: cleanPhone || u.phone,
              scope: cleanScope,
              password: cleanPassword || u.password,
            }
          : u
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));

    return { ok: true };
  };

  const logout = () => {
    setActiveToast(null);
    setState((prev) => ({ ...prev, currentUserId: null }));
    navigate('auth', { authMode: 'signin' });
  };

  const checkVehicleProximityNotification = (
    routeObj: ScheduledVehicleRoute,
    nextIdx: number,
    etaMinutes: number,
    pinnedMap: Record<string, string>
  ): AppNotification | null => {
    const pinnedId = pinnedMap[routeObj.id] || routeObj.stops[3]?.id;
    const pinnedIdx = routeObj.stops.findIndex((s) => s.id === pinnedId);
    if (pinnedIdx < 0) return null;
    const pinnedStop = routeObj.stops[pinnedIdx];
    const currentStop = routeObj.stops[nextIdx];
    const stopsAway = pinnedIdx - nextIdx;

    if (stopsAway === 1) {
      return buildNotification({
        recipientRole: 'CITIZEN',
        title: `Collection Van 1 Stop Away (${pinnedStop.stopName})`,
        message: `${routeObj.vehicleReg} (${routeObj.routeCode}) just reached ${currentStop.stopName} and is approaching ${pinnedStop.stopName} (ETA ${etaMinutes} min).`,
        severity: 'warning',
        category: 'VEHICLE_NEARBY',
        actionRoute: 'citizen-track',
        actionLabel: 'Track Live Van',
        relatedEntityId: routeObj.id,
      });
    }
    if (stopsAway === 0) {
      return buildNotification({
        recipientRole: 'CITIZEN',
        title: `Collection Vehicle Arrived at ${pinnedStop.stopName}!`,
        message: `${routeObj.vehicleReg} (${routeObj.routeCode}) is at your pinned stop now. Bring segregated Dry & Wet bins outside.`,
        severity: 'success',
        category: 'VEHICLE_NEARBY',
        actionRoute: 'citizen-track',
        actionLabel: 'View Live Status',
        relatedEntityId: routeObj.id,
      });
    }
    return null;
  };

  const advanceVehicleStop = (routeId: string) => {
    const currentRoute = state.vehicleRoutes.find((r) => r.id === routeId);
    let generatedNotif: AppNotification | null = null;
    if (currentRoute) {
      const maxIdx = currentRoute.stops.length - 1;
      const nextIdx =
        currentRoute.currentStopIndex >= maxIdx ? 0 : currentRoute.currentStopIndex + 1;
      const etaMinutes = nextIdx >= maxIdx ? 0 : Math.max(2, (maxIdx - nextIdx) * 3);
      generatedNotif = checkVehicleProximityNotification(
        currentRoute,
        nextIdx,
        etaMinutes,
        state.pinnedStopsByRoute
      );
    }

    setState((prev) => ({
      ...prev,
      vehicleRoutes: prev.vehicleRoutes.map((r) => {
        if (r.id !== routeId) return r;
        const maxIdx = r.stops.length - 1;
        const nextIdx = r.currentStopIndex >= maxIdx ? 0 : r.currentStopIndex + 1;
        const currentStop = r.stops[nextIdx];
        const nextStop = r.stops[Math.min(nextIdx + 1, maxIdx)];
        return {
          ...r,
          currentStopIndex: nextIdx,
          currentLat: currentStop?.lat ?? r.currentLat,
          currentLng: currentStop?.lng ?? r.currentLng,
          etaMinutesToNext: nextIdx >= maxIdx ? 0 : Math.max(2, (maxIdx - nextIdx) * 3),
          lastPingIst: `${nextStop?.scheduledTimeIst ?? '08:00'} IST`,
        };
      }),
      notifications: generatedNotif
        ? [generatedNotif, ...prev.notifications].slice(0, 40)
        : prev.notifications,
    }));

    if (generatedNotif) {
      maybeShowToast(generatedNotif);
    }
  };

  const updateVehicleLiveCoords = (routeId: string, lat: number, lng: number) => {
    const matched = state.vehicleRoutes.find((r) => r.id === routeId);
    if (!matched) return;

    let closestIdx = matched.currentStopIndex;
    let minDist = Infinity;
    matched.stops.forEach((st, idx) => {
      const dist = haversineDistanceKm(lat, lng, st.lat, st.lng);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = idx;
      }
    });

    const maxIdx = matched.stops.length - 1;
    const nextIdx = minDist <= 0.45 ? closestIdx : matched.currentStopIndex;
    const etaMinutes = nextIdx >= maxIdx ? 0 : Math.max(2, (maxIdx - nextIdx) * 3);
    const liveNotif =
      nextIdx !== matched.currentStopIndex
        ? checkVehicleProximityNotification(matched, nextIdx, etaMinutes, state.pinnedStopsByRoute)
        : null;

    setState((prev) => ({
      ...prev,
      vehicleRoutes: prev.vehicleRoutes.map((r) =>
        r.id === routeId
          ? {
              ...r,
              currentLat: Number(lat.toFixed(5)),
              currentLng: Number(lng.toFixed(5)),
              currentStopIndex: nextIdx,
              etaMinutesToNext: etaMinutes,
              liveGpsActive: true,
              lastPingIst: formatIstTimeOnly(),
            }
          : r
      ),
      notifications: liveNotif
        ? [liveNotif, ...prev.notifications].slice(0, 40)
        : prev.notifications,
    }));

    if (liveNotif) {
      maybeShowToast(liveNotif);
    }
  };

  const resetVehicleRoute = (routeId: string) => {
    const seedMatch = SEED_VEHICLE_ROUTES.find((s) => s.id === routeId);
    if (!seedMatch) return;
    setState((prev) => ({
      ...prev,
      vehicleRoutes: prev.vehicleRoutes.map((r) => (r.id === routeId ? seedMatch : r)),
    }));
  };

  const scanRouteStopQr = (
    qrCode: string
  ): {
    ok: boolean;
    message: string;
    routeCode?: string;
    stopName?: string;
    visitedAtIst?: string;
  } => {
    const normalized = extractQrStopCode(qrCode);
    if (!normalized) {
      return {
        ok: false,
        message: 'Enter or scan a valid NMC stop QR tag code (e.g. NMC-QR-W04-04).',
      };
    }

    let matchedRoute: ScheduledVehicleRoute | undefined;
    let matchedStopIdx = -1;

    for (const r of state.vehicleRoutes) {
      const idx = r.stops.findIndex((s) => s.qrStopCode.toUpperCase() === normalized);
      if (idx >= 0) {
        matchedRoute = r;
        matchedStopIdx = idx;
        break;
      }
    }

    if (!matchedRoute || matchedStopIdx < 0) {
      return {
        ok: false,
        message: `Unrecognized NMC stop QR code "${normalized}". Verify the ward pole QR plate and retry.`,
      };
    }

    const driver = currentUser ?? state.users.find((u) => u.role === 'DRIVER')!;
    const targetStop = matchedRoute.stops[matchedStopIdx];
    const visitedAtIst = formatIstTimeOnly();
    const maxIdx = matchedRoute.stops.length - 1;
    const nextIdx = Math.max(matchedRoute.currentStopIndex, matchedStopIdx);

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${driver.name} (DRIVER)`,
      action: 'STOP_QR_SCANNED',
      targetEntity: targetStop.qrStopCode,
      summary: `Area "${targetStop.stopName}" (${matchedRoute.routeCode}) verified visited via QR scan at ${visitedAtIst}.`,
      tone: 'success',
    };

    const etaMinutes = nextIdx >= maxIdx ? 0 : Math.max(2, (maxIdx - nextIdx) * 3);
    const proximityNotif = checkVehicleProximityNotification(
      matchedRoute,
      nextIdx,
      etaMinutes,
      state.pinnedStopsByRoute
    );

    setState((prev) => ({
      ...prev,
      vehicleRoutes: prev.vehicleRoutes.map((r) => {
        if (r.id !== matchedRoute!.id) return r;
        return {
          ...r,
          currentStopIndex: nextIdx,
          currentLat: targetStop.lat,
          currentLng: targetStop.lng,
          etaMinutesToNext: etaMinutes,
          lastPingIst: visitedAtIst,
          stops: r.stops.map((st, idx) =>
            idx === matchedStopIdx
              ? {
                  ...st,
                  visitedAtIst,
                  visitedByDriver: driver.name,
                }
              : st
          ),
        };
      }),
      auditLogs: [log, ...prev.auditLogs],
      notifications: proximityNotif
        ? [proximityNotif, ...prev.notifications].slice(0, 40)
        : prev.notifications,
    }));

    if (proximityNotif) {
      maybeShowToast(proximityNotif);
    }

    return {
      ok: true,
      message: `${targetStop.stopName} marked visited (${visitedAtIst}).`,
      routeCode: matchedRoute.routeCode,
      stopName: targetStop.stopName,
      visitedAtIst,
    };
  };

  const getAreaVehicleForWard = (wardLabel: string) => {
    const wardPrefix = wardLabel.split(' — ')[0];
    const matchedSchedule = state.schedules.find((s) => s.wardArea.startsWith(wardPrefix));
    const preferredReg =
      matchedSchedule?.vehicle ||
      (wardPrefix.includes('07') ? 'MH-15-GV-5104' : 'MH-15-GV-4821');
    const matchedVehicle =
      state.vehicles.find((v) => v.registration === preferredReg) || state.vehicles[0];
    const matchedDriver =
      state.users.find(
        (u) => u.role === 'DRIVER' && u.status === 'ACTIVE' && u.vehicleNumber === matchedVehicle?.registration
      ) ||
      state.users.find((u) => u.role === 'DRIVER' && u.status === 'ACTIVE');

    return {
      vehicleReg: matchedVehicle?.registration || 'MH-15-GV-4821',
      vehicleType: matchedVehicle?.type || 'Tipper Truck',
      driverId: matchedDriver?.id || 'usr-drv-104',
      driverName: matchedDriver?.name || 'Santosh Pawar',
    };
  };

  const requestEventVehicle = (input: {
    eventName: string;
    eventDate: string;
    timeWindow: string;
    guestScale: EventPickupRequest['guestScale'];
    wasteType: WasteType;
    ward: string;
    areaAddress: string;
    vehicleReg: string;
    notes?: string;
  }): EventPickupRequest => {
    const actorUser = currentUser ?? state.users[0];
    const driver =
      state.users.find(
        (u) => u.role === 'DRIVER' && u.status === 'ACTIVE' && u.vehicleNumber === input.vehicleReg
      ) || state.users.find((u) => u.role === 'DRIVER' && u.status === 'ACTIVE');
    const nextNum = 115 + state.eventRequests.length;
    const reference = `EVT-2026-0${nextNum}`;
    const ts = formatIstNow(false);

    const newReq: EventPickupRequest = {
      id: `evt-${Date.now()}`,
      reference,
      citizenId: actorUser.id,
      citizenName: actorUser.name,
      citizenPhone: actorUser.phone || '+91 98230 11204',
      eventName: input.eventName.trim(),
      eventDate: input.eventDate,
      timeWindow: input.timeWindow,
      guestScale: input.guestScale,
      wasteType: input.wasteType,
      ward: input.ward,
      areaAddress: input.areaAddress.trim(),
      assignedVehicleReg: input.vehicleReg,
      assignedDriverId: driver?.id,
      assignedDriverName: driver?.name,
      notes: input.notes?.trim() || undefined,
      status: 'REQUESTED',
      createdAtIst: ts,
    };

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${actorUser.name} (${actorUser.role})`,
      action: 'EVENT_VEHICLE_REQUESTED',
      targetEntity: reference,
      summary: `Event "${newReq.eventName}" (${input.wasteType}) requested area vehicle ${input.vehicleReg} in ${input.ward}.`,
    };

    setState((prev) => ({
      ...prev,
      eventRequests: [newReq, ...prev.eventRequests],
      auditLogs: [log, ...prev.auditLogs],
    }));

    return newReq;
  };

  const approveEventVehicle = (eventId: string, vehicleReg: string, driverId: string) => {
    const sup = currentUser ?? state.users.find((u) => u.role === 'SUPERVISOR')!;
    const driver = state.users.find((u) => u.id === driverId);
    const target = state.eventRequests.find((r) => r.id === eventId);
    if (!target || !driver) return;

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${sup.name} (SUPERVISOR)`,
      action: 'EVENT_VEHICLE_DISPATCHED',
      targetEntity: target.reference,
      summary: `Approved ${vehicleReg} (${driver.name}) for "${target.eventName}" on ${target.eventDate}.`,
      tone: 'success',
    };

    setState((prev) => ({
      ...prev,
      eventRequests: prev.eventRequests.map((r) =>
        r.id === eventId
          ? {
              ...r,
              status: 'DISPATCH_APPROVED',
              assignedVehicleReg: vehicleReg,
              assignedDriverId: driver.id,
              assignedDriverName: driver.name,
            }
          : r
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const declineEventVehicle = (eventId: string, reason: string) => {
    const sup = currentUser ?? state.users.find((u) => u.role === 'SUPERVISOR')!;
    const target = state.eventRequests.find((r) => r.id === eventId);
    if (!target) return;

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${sup.name} (SUPERVISOR)`,
      action: 'EVENT_VEHICLE_DECLINED',
      targetEntity: target.reference,
      summary: reason.trim(),
      tone: 'error',
    };

    setState((prev) => ({
      ...prev,
      eventRequests: prev.eventRequests.map((r) =>
        r.id === eventId ? { ...r, status: 'DECLINED', declineReason: reason.trim() } : r
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const completeEventVehicle = (eventId: string) => {
    const driver = currentUser ?? state.users.find((u) => u.role === 'DRIVER')!;
    const target = state.eventRequests.find((r) => r.id === eventId);
    if (!target) return;

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${driver.name} (DRIVER)`,
      action: 'EVENT_VEHICLE_COMPLETED',
      targetEntity: target.reference,
      summary: `Event waste collected from ${target.areaAddress} using ${target.assignedVehicleReg}.`,
      tone: 'success',
    };

    setState((prev) => ({
      ...prev,
      eventRequests: prev.eventRequests.map((r) =>
        r.id === eventId ? { ...r, status: 'COMPLETED' } : r
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const submitComplaint = (input: SubmitComplaintInput): ComplaintRecord => {
    const actorUser = currentUser ?? state.users[0];
    const nextNum = 4183 + state.complaints.length - SEED_COMPLAINTS.length;
    const reference = `NMC-2026-0${nextNum}`;
    const ts = formatIstNow(false);
    const wardObj = state.wards.find((w) => input.ward.startsWith(w.code));
    const newComplaint: ComplaintRecord = {
      id: `cmp-${Date.now()}`,
      reference,
      citizenId: actorUser.id,
      citizenName: actorUser.name,
      categoryKey: input.categoryKey,
      categoryLabel: input.categoryLabel,
      wasteType: input.wasteType,
      title: input.title,
      description: input.description.trim(),
      ward: input.ward,
      area: input.area.trim(),
      zone: wardObj?.zone ?? 'Zone A',
      latitude: input.latitude?.trim() || undefined,
      longitude: input.longitude?.trim() || undefined,
      submittedAtIst: ts,
      submittedDateShort: formatIstDateShort(),
      priority: 'Medium',
      status: 'SUBMITTED',
      beforePhotoUrl: input.beforePhotoUrl,
      beforePhotoName: input.beforePhotoName,
      beforePhotoMeta: input.beforePhotoMeta,
      timeline: [
        {
          id: `tl-${Date.now()}`,
          statusLabel: 'SUBMITTED',
          tone: 'outline',
          description: `Complaint logged by ${actorUser.name} with reference ${reference}.`,
          timestampIst: ts,
        },
      ],
    };
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${actorUser.name} (${actorUser.role})`,
      action: 'COMPLAINT_SUBMITTED',
      targetEntity: reference,
      summary: `${input.categoryLabel} reported in ${input.ward} (${input.area}).`,
    };
    const criticalHospitalNotif =
      input.wasteType === 'HOSPITAL'
        ? buildNotification({
            recipientRole: 'ADMIN',
            title: `Critical Bio-Medical Waste Alert: ${reference}`,
            message: `Hospital / Biomedical hazard logged in ${input.ward} (${input.area}). Dedicated containment dispatch & audit verification required.`,
            severity: 'critical',
            category: 'SYSTEM_CRITICAL',
            actionRoute: 'admin-audit',
            actionLabel: 'Inspect Audit Log',
            relatedEntityId: reference,
          })
        : null;

    setState((prev) => ({
      ...prev,
      complaints: [newComplaint, ...prev.complaints],
      auditLogs: [log, ...prev.auditLogs],
      notifications: criticalHospitalNotif
        ? [criticalHospitalNotif, ...prev.notifications].slice(0, 40)
        : prev.notifications,
    }));
    if (criticalHospitalNotif) {
      maybeShowToast(criticalHospitalNotif);
    }
    setSelectedComplaintId(newComplaint.id);
    return newComplaint;
  };

  const deleteCitizenComplaint = (complaintId: string): boolean => {
    const target = state.complaints.find((c) => c.id === complaintId);
    if (!target || target.status !== 'SUBMITTED') {
      return false;
    }
    const actorUser = currentUser ?? state.users[0];
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${actorUser.name} (${actorUser.role})`,
      action: 'COMPLAINT_DELETED',
      targetEntity: target.reference,
      summary: `Citizen withdrew newly submitted complaint ${target.reference} (${target.ward}).`,
      tone: 'warning',
    };
    const remaining = state.complaints.filter((c) => c.id !== complaintId);
    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.filter((c) => c.id !== complaintId),
      auditLogs: [log, ...prev.auditLogs],
    }));
    if (selectedComplaintId === complaintId) {
      setSelectedComplaintId(remaining[0]?.id || '');
    }
    return true;
  };

  const assignComplaint = (
    complaintId: string,
    input: { priority: PriorityLevel; driverId: string; vehicleReg: string }
  ) => {
    const sup = currentUser ?? state.users.find((u) => u.role === 'SUPERVISOR')!;
    const driver = state.users.find((u) => u.id === input.driverId);
    const ts = formatIstNow(false);
    const target = state.complaints.find((c) => c.id === complaintId);
    if (!driver || !target) return;

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${sup.name} (SUPERVISOR)`,
      action: 'TASK_ASSIGNED',
      targetEntity: target.reference,
      summary: `Assigned to ${driver.name} (${input.vehicleReg}) · Priority ${input.priority}.`,
    };

    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              priority: input.priority,
              status: 'ASSIGNED',
              assignedDriverId: driver.id,
              assignedDriverName: driver.name,
              assignedVehicle: input.vehicleReg,
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  statusLabel: 'ASSIGNED',
                  tone: 'secondary',
                  description: `Assigned to Driver ${driver.name} (Vehicle ${input.vehicleReg}). Priority: ${input.priority}.`,
                  timestampIst: ts,
                },
                ...c.timeline,
              ],
            }
          : c
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const rejectComplaint = (complaintId: string, reason: string) => {
    const sup = currentUser ?? state.users.find((u) => u.role === 'SUPERVISOR')!;
    const target = state.complaints.find((c) => c.id === complaintId);
    if (!target) return;
    const ts = formatIstNow(false);

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${sup.name} (SUPERVISOR)`,
      action: 'COMPLAINT_REJECTED',
      targetEntity: target.reference,
      summary: `Reason: ${reason.trim()}`,
      tone: 'error',
    };

    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              status: 'REJECTED',
              rejectionReason: reason.trim(),
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  statusLabel: 'REJECTED',
                  tone: 'error',
                  description: `Rejected by Supervisor ${sup.name}: ${reason.trim()}`,
                  timestampIst: ts,
                },
                ...c.timeline,
              ],
            }
          : c
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const startDriverTask = (complaintId: string) => {
    const driver = currentUser ?? state.users.find((u) => u.role === 'DRIVER')!;
    const target = state.complaints.find((c) => c.id === complaintId);
    if (!target) return;
    const ts = formatIstNow(false);

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${driver.name} (DRIVER)`,
      action: 'TASK_STARTED',
      targetEntity: target.reference,
      summary: 'Driver checked in on site and started cleanup task.',
    };

    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              status: 'IN_PROGRESS',
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  statusLabel: 'IN_PROGRESS',
                  tone: 'warning',
                  description: `Driver ${driver.name} started work on site.`,
                  timestampIst: ts,
                },
                ...c.timeline,
              ],
            }
          : c
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const submitDriverEvidence = (
    complaintId: string,
    input: { photoUrl: string; photoName: string; photoMeta: string; note: string }
  ) => {
    const driver = currentUser ?? state.users.find((u) => u.role === 'DRIVER')!;
    const target = state.complaints.find((c) => c.id === complaintId);
    if (!target) return;
    const ts = formatIstNow(false);

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${driver.name} (DRIVER)`,
      action: 'EVIDENCE_UPLOADED',
      targetEntity: target.reference,
      summary: `Completion photo ${input.photoName} uploaded for supervisor verification.`,
    };

    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              status: 'PENDING_VERIFICATION',
              afterPhotoUrl: input.photoUrl,
              afterPhotoName: input.photoName,
              afterPhotoMeta: input.photoMeta,
              driverCompletionNote: input.note.trim(),
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  statusLabel: 'PENDING_VERIFICATION',
                  tone: 'primary',
                  description: `Driver ${driver.name} uploaded completion photo (${input.photoName}).`,
                  timestampIst: ts,
                },
                ...c.timeline,
              ],
            }
          : c
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const reportDriverBlocker = (complaintId: string, reason: string) => {
    const driver = currentUser ?? state.users.find((u) => u.role === 'DRIVER')!;
    const target = state.complaints.find((c) => c.id === complaintId);
    if (!target) return;
    const ts = formatIstNow(false);

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${driver.name} (DRIVER)`,
      action: 'BLOCKER_REPORTED',
      targetEntity: target.reference,
      summary: reason.trim(),
      tone: 'warning',
    };

    const blockerNotif = buildNotification({
      recipientRole: 'ADMIN',
      title: `Field Route Blocker: ${target.reference}`,
      message: `Driver ${driver.name} reported operational blocker in ${target.ward}: ${reason.trim()}`,
      severity: 'warning',
      category: 'SYSTEM_CRITICAL',
      actionRoute: 'admin-audit',
      actionLabel: 'Open Audit Log',
      relatedEntityId: target.reference,
    });

    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              blockerNote: reason.trim(),
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  statusLabel: 'BLOCKER_REPORTED',
                  tone: 'warning',
                  description: `Driver ${driver.name} reported field blocker: ${reason.trim()}`,
                  timestampIst: ts,
                },
                ...c.timeline,
              ],
            }
          : c
      ),
      auditLogs: [log, ...prev.auditLogs],
      notifications: [blockerNotif, ...prev.notifications].slice(0, 40),
    }));
    maybeShowToast(blockerNotif);
  };

  const approveVerification = (complaintId: string) => {
    const sup = currentUser ?? state.users.find((u) => u.role === 'SUPERVISOR')!;
    const target = state.complaints.find((c) => c.id === complaintId);
    if (!target) return;
    const ts = formatIstNow(false);

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${sup.name} (SUPERVISOR)`,
      action: 'RESOLUTION_VERIFIED',
      targetEntity: target.reference,
      summary: 'Completion evidence verified; complaint marked RESOLVED.',
      tone: 'success',
    };

    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              status: 'RESOLVED',
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  statusLabel: 'RESOLVED',
                  tone: 'success',
                  description: `Supervisor ${sup.name} verified completion evidence.`,
                  timestampIst: ts,
                },
                ...c.timeline,
              ],
            }
          : c
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const returnVerification = (complaintId: string, reason: string) => {
    const sup = currentUser ?? state.users.find((u) => u.role === 'SUPERVISOR')!;
    const target = state.complaints.find((c) => c.id === complaintId);
    if (!target) return;
    const ts = formatIstNow(false);

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${sup.name} (SUPERVISOR)`,
      action: 'EVIDENCE_RETURNED',
      targetEntity: target.reference,
      summary: `Returned to driver: ${reason.trim()}`,
      tone: 'warning',
    };

    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              status: 'IN_PROGRESS',
              returnReason: reason.trim(),
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  statusLabel: 'RETURNED_TO_DRIVER',
                  tone: 'warning',
                  description: `Supervisor ${sup.name} returned evidence: ${reason.trim()}`,
                  timestampIst: ts,
                },
                ...c.timeline,
              ],
            }
          : c
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const submitCitizenFeedback = (
    complaintId: string,
    feedback: Omit<CitizenFeedback, 'submittedAtIst'>
  ) => {
    const citizen = currentUser ?? state.users[0];
    const target = state.complaints.find((c) => c.id === complaintId);
    if (!target) return;
    const ts = formatIstNow(false);

    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${citizen.name} (CITIZEN)`,
      action: 'FEEDBACK_SUBMITTED',
      targetEntity: target.reference,
      summary: `Citizen rated resolution as "${feedback.rating}".`,
    };

    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              feedback: {
                ...feedback,
                submittedAtIst: ts,
              },
            }
          : c
      ),
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const addStaffUser = (input: {
    name: string;
    email: string;
    role: UserRole;
    scope: string;
    vehicleNumber?: string;
  }) => {
    const admin = currentUser ?? state.users.find((u) => u.role === 'ADMIN')!;
    const driverCode =
      input.role === 'DRIVER' ? `DRV-${Math.floor(115 + Math.random() * 80)}` : undefined;
    const newUser: UserAccount = {
      id: `usr-${Date.now()}`,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      password: 'password123',
      role: input.role,
      scope: driverCode ? `${driverCode} · ${input.vehicleNumber || 'Unassigned'}` : input.scope.trim(),
      driverCode,
      vehicleNumber: input.vehicleNumber,
      status: 'ACTIVE',
    };
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${admin.name} (ADMIN)`,
      action: 'USER_PROVISIONED',
      targetEntity: newUser.driverCode || newUser.email,
      summary: `Created ${newUser.role} account for ${newUser.name} (${newUser.scope}).`,
    };
    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const updateUserRole = (userId: string, role: UserRole, scope: string) => {
    const admin = currentUser ?? state.users.find((u) => u.role === 'ADMIN')!;
    const target = state.users.find((u) => u.id === userId);
    if (!target) return;
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${admin.name} (ADMIN)`,
      action: 'ROLE_UPDATED',
      targetEntity: target.driverCode || target.email,
      summary: `${target.name} role updated to ${role} (${scope}).`,
    };
    const roleNotif = buildNotification({
      recipientRole: 'ADMIN',
      title: `RBAC Role Change: ${target.name}`,
      message: `Access role changed from ${target.role} to ${role} (${scope}) by ${admin.name}.`,
      severity: role === 'ADMIN' ? 'critical' : 'warning',
      category: 'SYSTEM_CRITICAL',
      actionRoute: 'admin-audit',
      actionLabel: 'Audit Log',
      relatedEntityId: target.id,
    });
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, role, scope } : u)),
      auditLogs: [log, ...prev.auditLogs],
      notifications: [roleNotif, ...prev.notifications].slice(0, 40),
    }));
    maybeShowToast(roleNotif);
  };

  const toggleUserStatus = (userId: string) => {
    const admin = currentUser ?? state.users.find((u) => u.role === 'ADMIN')!;
    const target = state.users.find((u) => u.id === userId);
    if (!target) return;
    const nextStatus = target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${admin.name} (ADMIN)`,
      action: nextStatus === 'INACTIVE' ? 'USER_DEACTIVATED' : 'USER_ACTIVATED',
      targetEntity: target.driverCode || target.email,
      summary: `${target.role} ${target.name} set to ${nextStatus}.`,
    };
    const statusNotif = buildNotification({
      recipientRole: 'ADMIN',
      title:
        nextStatus === 'INACTIVE'
          ? `Critical Access Revoked: ${target.name}`
          : `Staff Account Reactivated: ${target.name}`,
      message:
        nextStatus === 'INACTIVE'
          ? `${target.role} (${target.scope}) marked INACTIVE. Reassign active routes if applicable.`
          : `${target.role} (${target.scope}) restored to ACTIVE duty.`,
      severity: nextStatus === 'INACTIVE' ? 'critical' : 'success',
      category: 'SYSTEM_CRITICAL',
      actionRoute: 'admin-master',
      actionLabel: 'Staff Directory',
      relatedEntityId: target.id,
    });
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)),
      auditLogs: [log, ...prev.auditLogs],
      notifications: [statusNotif, ...prev.notifications].slice(0, 40),
    }));
    maybeShowToast(statusNotif);
  };

  const addWard = (input: { code: string; name: string; zone: string; areas: string[] }) => {
    const admin = currentUser ?? state.users.find((u) => u.role === 'ADMIN')!;
    const newWard: WardRecord = {
      id: `ward-${Date.now()}`,
      code: input.code.trim(),
      name: input.name.trim(),
      zone: input.zone.trim(),
      areas: input.areas,
      status: 'ACTIVE',
    };
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${admin.name} (ADMIN)`,
      action: 'WARD_CREATED',
      targetEntity: newWard.code,
      summary: `Added ${newWard.code} (${newWard.name}) under ${newWard.zone}.`,
    };
    setState((prev) => ({
      ...prev,
      wards: [...prev.wards, newWard],
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const addVehicle = (input: { registration: string; type: string; zone: string }) => {
    const admin = currentUser ?? state.users.find((u) => u.role === 'ADMIN')!;
    const newVeh: VehicleRecord = {
      id: `veh-${Date.now()}`,
      registration: input.registration.trim().toUpperCase(),
      type: input.type.trim(),
      zone: input.zone.trim(),
      status: 'Active',
    };
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${admin.name} (ADMIN)`,
      action: 'VEHICLE_ADDED',
      targetEntity: newVeh.registration,
      summary: `Added ${newVeh.type} (${newVeh.registration}) in ${newVeh.zone}.`,
    };
    setState((prev) => ({
      ...prev,
      vehicles: [...prev.vehicles, newVeh],
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const toggleVehicleStatus = (vehicleId: string) => {
    const admin = currentUser ?? state.users.find((u) => u.role === 'ADMIN')!;
    const target = state.vehicles.find((v) => v.id === vehicleId);
    if (!target) return;
    const nextStatus = target.status === 'Active' ? 'Maintenance' : 'Active';
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${admin.name} (ADMIN)`,
      action: 'VEHICLE_STATUS_CHANGED',
      targetEntity: target.registration,
      summary: `Vehicle ${target.registration} marked ${nextStatus}.`,
    };
    const fleetNotif = buildNotification({
      recipientRole: 'ADMIN',
      title:
        nextStatus === 'Maintenance'
          ? `Critical Fleet Status: ${target.registration} Offline`
          : `Fleet Restored: ${target.registration} Active`,
      message:
        nextStatus === 'Maintenance'
          ? `${target.type} (${target.zone}) placed into Maintenance. Scheduled pickups assigned to this truck require backup.`
          : `${target.type} (${target.zone}) returned to active ward duty.`,
      severity: nextStatus === 'Maintenance' ? 'critical' : 'success',
      category: 'SYSTEM_CRITICAL',
      actionRoute: 'admin-master',
      actionLabel: 'Fleet Status',
      relatedEntityId: target.id,
    });
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId ? { ...v, status: nextStatus } : v
      ),
      auditLogs: [log, ...prev.auditLogs],
      notifications: [fleetNotif, ...prev.notifications].slice(0, 40),
    }));
    maybeShowToast(fleetNotif);
  };

  const addSchedule = (input: {
    wardArea: string;
    windowIst: string;
    frequency: string;
    vehicle: string;
  }) => {
    const admin = currentUser ?? state.users.find((u) => u.role === 'ADMIN')!;
    const newSched: CollectionSchedule = {
      id: `sch-${Date.now()}`,
      wardArea: input.wardArea.trim(),
      windowIst: input.windowIst.trim(),
      frequency: input.frequency.trim(),
      vehicle: input.vehicle.trim(),
      status: 'ACTIVE',
    };
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${admin.name} (ADMIN)`,
      action: 'SCHEDULE_CREATED',
      targetEntity: newSched.wardArea,
      summary: `Added collection window ${newSched.windowIst} IST with vehicle ${newSched.vehicle}.`,
    };
    setState((prev) => ({
      ...prev,
      schedules: [...prev.schedules, newSched],
      auditLogs: [log, ...prev.auditLogs],
    }));
  };

  const toggleScheduleStatus = (scheduleId: string) => {
    const admin = currentUser ?? state.users.find((u) => u.role === 'ADMIN')!;
    const target = state.schedules.find((s) => s.id === scheduleId);
    if (!target) return;
    const nextStatus = target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const log: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestampIst: formatIstNow(true),
      actor: `${admin.name} (ADMIN)`,
      action: 'SCHEDULE_UPDATED',
      targetEntity: target.wardArea,
      summary: `Schedule for ${target.wardArea} set to ${nextStatus}.`,
    };
    const schedNotif = buildNotification({
      recipientRole: 'ADMIN',
      title:
        nextStatus === 'INACTIVE'
          ? `Schedule Suspended: ${target.wardArea}`
          : `Schedule Restored: ${target.wardArea}`,
      message:
        nextStatus === 'INACTIVE'
          ? `Morning collection window (${target.windowIst} IST, Vehicle ${target.vehicle}) has been suspended.`
          : `Collection window (${target.windowIst} IST) is back online.`,
      severity: nextStatus === 'INACTIVE' ? 'critical' : 'success',
      category: 'SYSTEM_CRITICAL',
      actionRoute: 'admin-master',
      actionLabel: 'View Schedules',
      relatedEntityId: target.id,
    });
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) =>
        s.id === scheduleId ? { ...s, status: nextStatus } : s
      ),
      auditLogs: [log, ...prev.auditLogs],
      notifications: [schedNotif, ...prev.notifications].slice(0, 40),
    }));
    maybeShowToast(schedNotif);
  };

  return (
    <AppContext.Provider
      value={{
        lang: state.lang,
        setLang,
        t,
        route,
        authInitialMode,
        selectedComplaintId,
        navigate,
        currentUser,
        users: state.users,
        wards: state.wards,
        vehicles: state.vehicles,
        schedules: state.schedules,
        vehicleRoutes: state.vehicleRoutes,
        pinnedStopsByRoute: state.pinnedStopsByRoute,
        eventRequests: state.eventRequests,
        complaints: state.complaints,
        detectedHotspots,
        auditLogs: state.auditLogs,
        notifications: state.notifications,
        activeToast,
        dismissToast,
        markNotificationRead,
        markAllNotificationsReadForRole,
        clearNotificationsForRole,
        pinStopForRoute,
        login,
        registerCitizen,
        updateProfile,
        enterPortalAsRole,
        logout,
        advanceVehicleStop,
        updateVehicleLiveCoords,
        resetVehicleRoute,
        scanRouteStopQr,
        getAreaVehicleForWard,
        requestEventVehicle,
        approveEventVehicle,
        declineEventVehicle,
        completeEventVehicle,
        submitComplaint,
        deleteCitizenComplaint,
        assignComplaint,
        rejectComplaint,
        startDriverTask,
        submitDriverEvidence,
        reportDriverBlocker,
        approveVerification,
        returnVerification,
        submitCitizenFeedback,
        addStaffUser,
        updateUserRole,
        toggleUserStatus,
        addWard,
        addVehicle,
        toggleVehicleStatus,
        addSchedule,
        toggleScheduleStatus,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
