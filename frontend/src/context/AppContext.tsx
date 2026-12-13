import { getLocation, type TaskCheckIn } from '../components/TaskQrCheckIn';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  loginApi,
  registerApi,
  logoutApi,
  getMeApi,
  updateMeApi,
  AuthUser,
} from '../api/auth';
import { registerLogoutHandler, tokenStore } from '../api/client';
import {
  listComplaintsApi,
  createComplaintApi,
  deleteComplaintApi,
  submitFeedbackApi,
} from '../api/complaints';
import { uploadEvidenceApi } from '../api/evidence';
import {
  fetchBootstrapApi,
  adminCreateWardApi,
  adminCreateVehicleApi,
  adminUpdateVehicleStatusApi,
  adminCreateScheduleApi,
  adminUpdateScheduleStatusApi,
} from '../api/masterData';
import {
  listNotificationsApi,
  markNotificationReadApi,
  markAllNotificationsReadApi,
  clearNotificationsApi,
} from '../api/notifications';
import {
  listOperationsComplaints,
  reviewComplaintApi,
  assignComplaintApi,
  rejectComplaintApi,
  verifyComplaintApi,
  returnComplaintApi,
} from '../api/operations';
import {
  listDriverTasksApi,
  startDriverTaskApi,
  submitDriverEvidenceApi,
  reportDriverBlockerApi,
  scanQrApi,
} from '../api/driver';
import {
  listRoutesApi,
  updateGpsApi,
} from '../api/routes';
import {
  listEventsApi,
  createEventApi,
  approveEventApi,
  declineEventApi,
  completeEventApi,
} from '../api/events';
import {
  listAdminUsersApi,
  createStaffUserApi,
  updateUserRoleApi,
  updateUserStatusApi,
} from '../api/admin';
import { fetchAuditLogsApi } from '../api/reports';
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
import { detectGarbageHotspots } from '../utils/geo';
import { maskMobileNumber } from '../utils/masking';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatIstNow(withSeconds = false): string {
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const utcMs = Date.now() + new Date().getTimezoneOffset() * 60 * 1000;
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
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const utcMs = Date.now() + new Date().getTimezoneOffset() * 60 * 1000;
  const ist = new Date(utcMs + istOffsetMs);
  return `${String(ist.getDate()).padStart(2,'0')} ${months[ist.getMonth()]} ${ist.getFullYear()}`;
}

function authUserToAccount(u: AuthUser): UserAccount {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    password: '',
    role: u.role,
    scope: u.scope,
    driverCode: u.driverCode,
    vehicleNumber: u.vehicleNumber,
    status: u.status,
  };
}

// ─── Persisted / cached state ─────────────────────────────────────────────────

const LANG_KEY = 'swachh_track_lang_v1';

function loadLang(): Language {
  try {
    return (localStorage.getItem(LANG_KEY) as Language) ?? 'en';
  } catch {
    return 'en';
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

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
  beforePhotoFile?: File | null;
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
  eventRequests: EventPickupRequest[];
  complaints: ComplaintRecord[];
  detectedHotspots: GarbageHotspot[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
  activeToast: AppNotification | null;
  dismissToast: () => void;
  isBootstrapping: boolean;
  startupError: string | null;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsReadForRole: (role: UserRole) => void;
  clearNotificationsForRole: (role: UserRole) => void;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerCitizen: (input: { name: string; email: string; phone: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
  updateProfile: (input: { name: string; phone: string; scope?: string; password?: string }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  sharedRouteId: string | null;
  setSharedRouteId: (id: string | null) => void;
  gpsNotice: string | null;
  scanRouteStopQr: (checkIn: TaskCheckIn) => Promise<{ ok: boolean; message: string; routeCode?: string; stopName?: string; visitedAtIst?: string }>;
  getAreaVehicleForWard: (wardLabel: string) => { vehicleReg: string; vehicleType: string; driverId: string; driverName: string };
  requestEventVehicle: (input: { eventName: string; eventDate: string; timeWindow: string; guestScale: EventPickupRequest['guestScale']; wasteType: WasteType; ward: string; areaAddress: string; vehicleReg: string; notes?: string }) => Promise<EventPickupRequest>;
  approveEventVehicle: (eventId: string, vehicleReg: string, driverId: string) => Promise<void>;
  declineEventVehicle: (eventId: string, reason: string) => Promise<void>;
  completeEventVehicle: (eventId: string) => Promise<void>;
  submitComplaint: (input: SubmitComplaintInput) => Promise<ComplaintRecord>;
  refreshComplaints: () => Promise<void>;
  deleteCitizenComplaint: (complaintId: string) => Promise<boolean>;
  assignComplaint: (complaintId: string, input: { priority: PriorityLevel; driverId: string; vehicleId: string; reason?: string }) => Promise<void>;
  reviewComplaint: (id: string, priority: PriorityLevel, internalNote?: string) => Promise<void>;
  rejectComplaint: (complaintId: string, reason: string) => Promise<void>;
  startDriverTask: (complaintId: string, checkIn: TaskCheckIn) => Promise<void>;
  submitDriverEvidence: (complaintId: string, input: { photoFile?: File | null; photoUrl: string; photoName: string; photoMeta: string; note: string }) => Promise<void>;
  reportDriverBlocker: (complaintId: string, reason: string) => Promise<void>;
  approveVerification: (complaintId: string) => Promise<void>;
  returnVerification: (complaintId: string, reason: string) => Promise<void>;
  submitCitizenFeedback: (complaintId: string, feedback: Omit<CitizenFeedback, 'submittedAtIst'>) => Promise<void>;
  addStaffUser: (input: { name: string; email: string; role: UserRole; scope: string; password: string; vehicleNumber?: string }) => Promise<void>;
  updateUserRole: (userId: string, role: UserRole, scope: string) => Promise<void>;
  toggleUserStatus: (userId: string) => Promise<void>;
  addWard: (input: { code: string; name: string; zone: string; areas: string[] }) => Promise<void>;
  addVehicle: (input: { registration: string; type: string; zone: string }) => Promise<void>;
  toggleVehicleStatus: (vehicleId: string) => Promise<void>;
  addSchedule: (input: { wardArea: string; windowIst: string; frequency: string; vehicle: string }) => Promise<void>;
  toggleScheduleStatus: (scheduleId: string) => Promise<void>;
  refreshDriverTasks: () => Promise<void>;
  refreshQueue: () => Promise<void>;
  refreshEventRequests: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Lightweight persisted: language only
  const [lang, setLangState] = useState<Language>(loadLang);

  // Auth
  const complaintRevision = useRef(0);
  const [sharedRouteId, setSharedRouteId] = useState<string | null>(null);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  // Navigation
  const [route, setRoute] = useState<ScreenRoute>('landing');
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'register'>('signin');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string>('');

  // Data caches (seed data as initial fallback)
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [wards, setWards] = useState<WardRecord[]>([]);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [schedules, setSchedules] = useState<CollectionSchedule[]>([]);
  const [vehicleRoutes, setVehicleRoutes] = useState<ScheduledVehicleRoute[]>([]);
  const [eventRequests, setEventRequests] = useState<EventPickupRequest[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activeToast, setActiveToast] = useState<AppNotification | null>(null);

  // Keep a ref for logout handler registration
  const logoutHandlerRegistered = useRef(false);

  // ── Toast ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!activeToast) return;
    const timer = window.setTimeout(() => setActiveToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [activeToast]);

  const dismissToast = () => setActiveToast(null);

  // ── Language ──────────────────────────────────────────────────────────────
  const setLang = (l: Language) => {
    setLangState(l);
    try { localStorage.setItem(LANG_KEY, l); } catch { /* ignore */ }
    document.documentElement.lang = l;
  };

  const t = (key: string): string =>
    TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key;

  // ── Navigation ────────────────────────────────────────────────────────────
  const defaultRouteForRole = (role: UserRole): ScreenRoute => {
    switch (role) {
      case 'CITIZEN':    return 'citizen-dashboard';
      case 'DRIVER':     return 'driver-tasks';
      case 'SUPERVISOR': return 'supervisor-dashboard';
      case 'ADMIN':      return 'admin-master';
    }
  };

  const navigate = (
    nextRoute: ScreenRoute,
    options?: { complaintId?: string; authMode?: 'signin' | 'register' }
  ) => {
    if (options?.complaintId || nextRoute === 'supervisor-review' || nextRoute === 'supervisor-verify') {
      setSelectedComplaintId(options?.complaintId ?? '');
    }
    if (options?.authMode)    setAuthInitialMode(options.authMode);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadPortalData = async (role: UserRole) => {
    setStartupError(null);
    const complaintsForRole = role === 'CITIZEN' ? listComplaintsApi()
      : role === 'DRIVER' ? listDriverTasksApi()
      : listOperationsComplaints();
    const loads = [
      fetchBootstrapApi(role !== 'ADMIN').then(({ wards, vehicles, schedules }) => {
        setWards(wards);
        setVehicles(vehicles);
        setSchedules(schedules);
      }),
      listRoutesApi().then(setVehicleRoutes),
      listNotificationsApi().then(setNotifications),
      complaintsForRole.then(setComplaints),
      listEventsApi().then(setEventRequests),
    ];
    if (role === 'ADMIN' || role === 'SUPERVISOR') {
      loads.push(listAdminUsersApi().then(setUsers));
    }
    if (role === 'ADMIN') loads.push(fetchAuditLogsApi().then(result => setAuditLogs(result.logs)));
    const results = await Promise.allSettled(loads);
    if (results.some(result => result.status === 'rejected')) {
      setStartupError('Some portal data could not be loaded. Reload to try again.');
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;

    async function bootSession() {
      try {
        if (tokenStore.getAccess()) {
          const user = await getMeApi();
          setCurrentUser(authUserToAccount(user));
          await loadPortalData(user.role);
          navigate(defaultRouteForRole(user.role));
        }
      } catch {
        setStartupError('Your session could not be restored. Please sign in again.');
        navigate('auth', { authMode: 'signin' });
      } finally {
        setIsBootstrapping(false);
      }
    }

    void bootSession();
  }, []);

  const clearPortalData = () => {
    setCurrentUser(null);
    setUsers([]);
    setWards([]);
    setVehicles([]);
    setSchedules([]);
    setVehicleRoutes([]);
    setSharedRouteId(null);
    setComplaints([]);
    setEventRequests([]);
    setAuditLogs([]);
    setNotifications([]);
    setActiveToast(null);
    setStartupError(null);
  };

  // Register the global logout callback once
  useEffect(() => {
    if (logoutHandlerRegistered.current) return;
    logoutHandlerRegistered.current = true;
    registerLogoutHandler(() => {
      clearPortalData();
      navigate('auth', { authMode: 'signin' });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const role = currentUser?.role;
    if (route === 'auth' || route === 'landing' || (role !== 'DRIVER' && role !== 'SUPERVISOR')) return;
    let active = true;
    let busy = false;
    const refresh = async () => {
      if (busy) return;
      busy = true;
      const revision = complaintRevision.current;
      try {
        const [records, events, alerts] = await Promise.all([
          role === 'DRIVER' ? listDriverTasksApi() : listOperationsComplaints(),
          listEventsApi(),
          listNotificationsApi(),
        ]);
        if (active && revision === complaintRevision.current) {
          setComplaints(records);
          setEventRequests(events);
          setNotifications(alerts);
          setStartupError(null);
        }
      } catch {
        if (active) setStartupError('Could not refresh portal data. The displayed records may be out of date.');
      } finally {
        busy = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 20000);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [currentUser?.id, currentUser?.role, route]);

  // ── Hotspots (computed) ───────────────────────────────────────────────────
  const detectedHotspots = useMemo(
    () => detectGarbageHotspots(complaints),
    [complaints]
  );

  // ── Auth actions ──────────────────────────────────────────────────────────
  const login = async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const result = await loginApi(email, password);
      const account = authUserToAccount(result.user);
      setCurrentUser(account);

      await loadPortalData(account.role);

      navigate(defaultRouteForRole(result.user.role));
      return { ok: true };
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? 'Unable to connect to the sign-in service.';
      return { ok: false, error: msg };
    }
  };

  const registerCitizen = async (input: {
    name: string; email: string; phone: string; password: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const result = await registerApi(input);
      const account = authUserToAccount(result.user);
      setCurrentUser(account);
      await loadPortalData(account.role);
      navigate('citizen-dashboard');
      return { ok: true };
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { message?: string; errors?: Array<{ message: string }> } } }).response?.data;
      const msg = data?.errors?.[0]?.message ?? data?.message
        ?? 'Unable to complete registration.';
      return { ok: false, error: msg };
    }
  };

  const updateProfile = async (input: {
    name: string; phone: string; scope?: string; password?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) return { ok: false, error: 'No active user session.' };
    try {
      const user = await updateMeApi({
        name: input.name,
        phone: input.phone,
        scope: input.scope,
        password: input.password || undefined,
      });
      setCurrentUser(authUserToAccount(user));
      return { ok: true };
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? 'Unable to update profile.';
      return { ok: false, error: msg };
    }
  };

  const logout = async () => {
    setActiveToast(null);
    try { await logoutApi(); } catch { /* best-effort */ }
    clearPortalData();
    navigate('auth', { authMode: 'signin' });
  };

  // ── Notifications ─────────────────────────────────────────────────────────
  const markNotificationRead = async (notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
    try { await markNotificationReadApi(notificationId); } catch { /* ignore */ }
  };

  const markAllNotificationsReadForRole = async (role: UserRole) => {
    setNotifications((prev) =>
      prev.map((n) => (n.recipientRole === role ? { ...n, read: true } : n))
    );
    try { await markAllNotificationsReadApi(); } catch { /* ignore */ }
  };

  const clearNotificationsForRole = async (role: UserRole) => {
    setNotifications((prev) => prev.filter((n) => n.recipientRole !== role));
    try { await clearNotificationsApi(); } catch { /* ignore */ }
  };

  // ── Vehicle tracking (local-only — GPS data lives in memory) ─────────────
  const updateVehicleLiveCoords = useCallback(async (routeId: string, lat: number, lng: number) => {
    const updated = await updateGpsApi(routeId, lat, lng);
    setVehicleRoutes(prev => prev.map(route => route.id === updated.id ? updated : route));
  }, []);

  useEffect(() => {
    if (!sharedRouteId || currentUser?.role !== 'DRIVER') {
      setGpsNotice(null);
      return;
    }
    const routeId = sharedRouteId;
    let active = true;
    let pending = false;
    setGpsNotice('Waiting for GPS…');

    async function publish() {
      if (!active || pending) return;
      pending = true;
      try {
        const { latitude, longitude, accuracy } = await getLocation();
        if (!active) return;
        if (accuracy > 100) throw new Error('Waiting for a more accurate GPS fix.');
        await updateVehicleLiveCoords(routeId, latitude, longitude);
        if (active) setGpsNotice('Vehicle position shared with citizens.');
      } catch (error) {
        if (active) setGpsNotice(error instanceof Error ? error.message : 'Could not publish vehicle location.');
      } finally {
        pending = false;
      }
    }

    void publish();
    const timer = window.setInterval(publish, 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [sharedRouteId, currentUser?.role, updateVehicleLiveCoords]);

  const scanRouteStopQr = async (
    checkIn: TaskCheckIn
  ): Promise<{ ok: boolean; message: string; routeCode?: string; stopName?: string; visitedAtIst?: string }> => {
    try {
      const result = await scanQrApi(checkIn);
      setVehicleRoutes(prev => prev.map(route => route.id === result.route.id ? result.route : route));
      const message = result.alreadyVisited
        ? `${result.stopName} was already verified at ${result.visitedAtIst}.`
        : `${result.stopName} marked visited.`;
      return { ok: true, message, ...result };
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message;
      return { ok: false, message: message ?? 'Could not verify the stop. Check your connection and scan again.' };
    }
  };

  const getAreaVehicleForWard = (wardLabel: string) => {
    const wardPrefix = wardLabel.split(' — ')[0];
    const matchedSchedule = schedules.find((s) => s.wardArea.startsWith(wardPrefix));
    const preferredReg = matchedSchedule?.vehicle ?? (wardPrefix.includes('07') ? 'MH-15-GV-5104' : 'MH-15-GV-4821');
    const matchedVehicle = vehicles.find((v) => v.registration === preferredReg) ?? vehicles[0];
    const matchedDriver =
      users.find((u) => u.role === 'DRIVER' && u.status === 'ACTIVE' && u.vehicleNumber === matchedVehicle?.registration)
      ?? users.find((u) => u.role === 'DRIVER' && u.status === 'ACTIVE');
    return {
      vehicleReg: matchedVehicle?.registration ?? 'MH-15-GV-4821',
      vehicleType: matchedVehicle?.type ?? 'Tipper Truck',
      driverId: matchedDriver?.id ?? '',
      driverName: matchedDriver?.name ?? 'Driver',
    };
  };

  // ── Complaints ────────────────────────────────────────────────────────────
  const refreshComplaints = async () => {
    try {
      const list = await listComplaintsApi();
      setComplaints(list);
    } catch { /* ignore */ }
  };

  const submitComplaint = async (input: SubmitComplaintInput): Promise<ComplaintRecord> => {
    let beforeEvidenceId: string | undefined;

    // Upload photo if provided as a File
    if (input.beforePhotoFile) {
      beforeEvidenceId = (await uploadEvidenceApi(input.beforePhotoFile, 'BEFORE', input.beforePhotoMeta)).id;
    }

    const idempotencyKey = `${currentUser?.id ?? 'anon'}-${Date.now()}`;

    const complaint = await createComplaintApi({
      categoryKey: input.categoryKey,
      categoryLabel: input.categoryLabel,
      wasteType: input.wasteType,
      title: input.title,
      description: input.description,
      ward: input.ward,
      area: input.area,
      latitude: input.latitude ? Number(input.latitude) : undefined,
      longitude: input.longitude ? Number(input.longitude) : undefined,
      beforeEvidenceId,
      idempotencyKey,
    });

    setComplaints((prev) => [complaint, ...prev]);
    setSelectedComplaintId(complaint.id);
    return complaint;
  };

  const deleteCitizenComplaint = async (complaintId: string): Promise<boolean> => {
    const target = complaints.find((c) => c.id === complaintId);
    if (!target || target.status !== 'SUBMITTED') return false;
    try {
      await deleteComplaintApi(complaintId);
      setComplaints((prev) => prev.filter((c) => c.id !== complaintId));
      return true;
    } catch {
      return false;
    }
  };

  const submitCitizenFeedback = async (
    complaintId: string,
    feedback: Omit<CitizenFeedback, 'submittedAtIst'>
  ) => {
    await submitFeedbackApi(complaintId, feedback);
    setComplaints((prev) =>
      prev.map((c) =>
        c.id === complaintId
          ? { ...c, feedback: { ...feedback, submittedAtIst: formatIstNow(false) } }
          : c
      )
    );
  };

  // ── Supervisor operations ─────────────────────────────────────────────────
  const refreshQueue = async () => {
    setComplaints(await listOperationsComplaints());
  };

  const reviewComplaint = async (id: string, priority: PriorityLevel, internalNote?: string) => {
    const updated = await reviewComplaintApi(id, { priority, internalNote, moveToUnderReview: true });
    complaintRevision.current += 1;
    setComplaints(prev => prev.map(complaint => complaint.id === id ? updated : complaint));
  };

  const assignComplaint = async (
    complaintId: string,
    input: { priority: PriorityLevel; driverId: string; vehicleId: string; reason?: string }
  ) => {
    const updated = await assignComplaintApi(complaintId, {
      driverId: input.driverId,
      vehicleId: input.vehicleId,
      priority: input.priority,
      reason: input.reason,
    });
    complaintRevision.current += 1;
    setComplaints((prev) => prev.map((c) => (c.id === complaintId ? updated : c)));
  };

  const rejectComplaint = async (complaintId: string, reason: string) => {
    const updated = await rejectComplaintApi(complaintId, reason);
    complaintRevision.current += 1;
    setComplaints((prev) => prev.map((c) => (c.id === complaintId ? updated : c)));
  };

  const approveVerification = async (complaintId: string) => {
    const updated = await verifyComplaintApi(complaintId);
    complaintRevision.current += 1;
    setComplaints((prev) => prev.map((c) => (c.id === complaintId ? updated : c)));
  };

  const returnVerification = async (complaintId: string, reason: string) => {
    const updated = await returnComplaintApi(complaintId, reason);
    complaintRevision.current += 1;
    setComplaints((prev) => prev.map((c) => (c.id === complaintId ? updated : c)));
  };

  // ── Driver tasks ──────────────────────────────────────────────────────────
  const refreshDriverTasks = async () => {
    try {
      const tasks = await listDriverTasksApi();
      setComplaints((prev) => {
        const taskIds = new Set(tasks.map((t) => t.id));
        return [...tasks, ...prev.filter((c) => !taskIds.has(c.id))];
      });
    } catch { /* ignore */ }
  };

  const startDriverTask = async (complaintId: string, checkIn: TaskCheckIn) => {
    const updated = await startDriverTaskApi(complaintId, checkIn);
    complaintRevision.current += 1;
    setComplaints((prev) => prev.map((c) => (c.id === complaintId ? updated : c)));
  };

  const submitDriverEvidence = async (
    complaintId: string,
    input: { photoFile?: File | null; photoUrl: string; photoName: string; photoMeta: string; note: string }
  ) => {
    if (!input.photoFile) throw new Error('Upload an after photo.');
    const evidence = await uploadEvidenceApi(input.photoFile, 'AFTER', input.photoMeta);
    const updated = await submitDriverEvidenceApi(complaintId, {
      evidenceId: evidence.id,
      note: input.note,
    });
    complaintRevision.current += 1;
    setComplaints((prev) => prev.map((c) => (c.id === complaintId ? updated : c)));
  };

  const reportDriverBlocker = async (complaintId: string, reason: string) => {
    const updated = await reportDriverBlockerApi(complaintId, reason);
    complaintRevision.current += 1;
    setComplaints((prev) => prev.map((c) => (c.id === complaintId ? updated : c)));
  };

  // ── Events ────────────────────────────────────────────────────────────────
  const refreshEventRequests = async () => {
    try {
      const list = await listEventsApi();
      setEventRequests(list);
    } catch { /* ignore */ }
  };

  const requestEventVehicle = async (input: {
    eventName: string; eventDate: string; timeWindow: string;
    guestScale: EventPickupRequest['guestScale']; wasteType: WasteType;
    ward: string; areaAddress: string; vehicleReg: string; notes?: string;
  }): Promise<EventPickupRequest> => {
    const event = await createEventApi({
      eventName: input.eventName,
      eventDate: input.eventDate,
      timeWindow: input.timeWindow,
      guestScale: input.guestScale,
      wasteType: input.wasteType,
      ward: input.ward,
      areaAddress: input.areaAddress,
      vehicleReg: input.vehicleReg,
      notes: input.notes,
    });
    setEventRequests((prev) => [event, ...prev]);
    return event;
  };

  const approveEventVehicle = async (eventId: string, vehicleReg: string, driverId: string) => {
    const updated = await approveEventApi(eventId, { vehicleReg, driverId });
    complaintRevision.current += 1;
    setEventRequests((prev) => prev.map((r) => (r.id === eventId ? updated : r)));
  };

  const declineEventVehicle = async (eventId: string, reason: string) => {
    const updated = await declineEventApi(eventId, reason);
    complaintRevision.current += 1;
    setEventRequests((prev) => prev.map((r) => (r.id === eventId ? updated : r)));
  };

  const completeEventVehicle = async (eventId: string) => {
    const updated = await completeEventApi(eventId);
    complaintRevision.current += 1;
    setEventRequests((prev) => prev.map((r) => (r.id === eventId ? updated : r)));
  };

  // ── Admin: users ──────────────────────────────────────────────────────────
  const addStaffUser = async (input: {
    name: string; email: string; role: UserRole; scope: string; password: string; vehicleNumber?: string;
  }) => {
    const user = await createStaffUserApi({
      name: input.name,
      email: input.email,
      role: input.role,
      scope: input.scope,
      vehicleNumber: input.vehicleNumber,
      password: input.password,
    });
    setUsers((prev) => [...prev, user]);
  };

  const updateUserRole = async (userId: string, role: UserRole, scope: string) => {
    const user = await updateUserRoleApi(userId, { role, scope });
    setUsers((prev) => prev.map((u) => (u.id === userId ? user : u)));
  };

  const toggleUserStatus = async (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const nextStatus = target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const user = await updateUserStatusApi(userId, nextStatus);
    setUsers((prev) => prev.map((u) => (u.id === userId ? user : u)));
  };

  // ── Admin: master data ────────────────────────────────────────────────────
  const addWard = async (input: { code: string; name: string; zone: string; areas: string[] }) => {
    const ward = await adminCreateWardApi(input);
    setWards((prev) => [...prev, { ...ward, areas: input.areas }]);
  };

  const addVehicle = async (input: { registration: string; type: string; zone: string }) => {
    const vehicle = await adminCreateVehicleApi(input);
    setVehicles((prev) => [...prev, vehicle]);
  };

  const toggleVehicleStatus = async (vehicleId: string) => {
    const target = vehicles.find((v) => v.id === vehicleId);
    if (!target) return;
    const nextStatus: 'ACTIVE' | 'MAINTENANCE' =
      target.status === 'Active' ? 'MAINTENANCE' : 'ACTIVE';
    const vehicle = await adminUpdateVehicleStatusApi(vehicleId, nextStatus);
    setVehicles((prev) => prev.map((v) => (v.id === vehicleId ? vehicle : v)));
  };

  const addSchedule = async (input: {
    wardArea: string; windowIst: string; frequency: string; vehicle: string;
  }) => {
    const schedule = await adminCreateScheduleApi({
      wardArea: input.wardArea,
      windowIst: input.windowIst,
      frequency: input.frequency,
      vehicle: input.vehicle,
    });
    setSchedules((prev) => [...prev, schedule]);
  };

  const toggleScheduleStatus = async (scheduleId: string) => {
    const target = schedules.find((s) => s.id === scheduleId);
    if (!target) return;
    const nextStatus: 'ACTIVE' | 'INACTIVE' = target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const schedule = await adminUpdateScheduleStatusApi(scheduleId, nextStatus);
    setSchedules((prev) => prev.map((s) => (s.id === scheduleId ? schedule : s)));
  };

  // ── Mask unused seedData symbols to satisfy imports ───────────────────────
  void maskMobileNumber;

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        route,
        authInitialMode,
        selectedComplaintId,
        navigate,
        currentUser,
        users,
        wards,
        vehicles,
        schedules,
        vehicleRoutes,
        eventRequests,
        complaints,
        detectedHotspots,
        auditLogs,
        notifications,
        activeToast,
        dismissToast,
        isBootstrapping,
        startupError,
        markNotificationRead,
        markAllNotificationsReadForRole,
        clearNotificationsForRole,
        login,
        registerCitizen,
        updateProfile,
        logout,
        sharedRouteId,
        setSharedRouteId,
        gpsNotice,
        scanRouteStopQr,
        getAreaVehicleForWard,
        requestEventVehicle,
        approveEventVehicle,
        declineEventVehicle,
        completeEventVehicle,
        submitComplaint,
        refreshComplaints,
        deleteCitizenComplaint,
        assignComplaint,
        reviewComplaint,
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
        refreshDriverTasks,
        refreshQueue,
        refreshEventRequests,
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
