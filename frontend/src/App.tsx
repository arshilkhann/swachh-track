/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { NotificationToast } from './components/NotificationCenter';
import { AppProvider, useApp } from './context/AppContext';
import { AdminAuditLogScreen } from './screens/AdminAuditLogScreen';
import { AdminMasterDataScreen } from './screens/AdminMasterDataScreen';
import { AdminReportsScreen } from './screens/AdminReportsScreen';
import { AuthPortalScreen } from './screens/AuthPortalScreen';
import { CitizenAwarenessScreen } from './screens/CitizenAwarenessScreen';
import { CitizenDashboardScreen } from './screens/CitizenDashboardScreen';
import { CitizenEventPickupScreen } from './screens/CitizenEventPickupScreen';
import { CitizenVehicleTrackerScreen } from './screens/CitizenVehicleTrackerScreen';
import { ComplaintDetailScreen } from './screens/ComplaintDetailScreen';
import { DriverQrScannerScreen } from './screens/DriverQrScannerScreen';
import { DriverTaskDetailScreen } from './screens/DriverTaskDetailScreen';
import { DriverTaskListScreen } from './screens/DriverTaskListScreen';
import { HotspotMapScreen } from './screens/HotspotMapScreen';
import { MyComplaintsScreen } from './screens/MyComplaintsScreen';
import { PublicLandingScreen } from './screens/PublicLandingScreen';
import { SubmitComplaintScreen } from './screens/SubmitComplaintScreen';
import { SupervisorComplaintQueueScreen } from './screens/SupervisorComplaintQueueScreen';
import { SupervisorDashboardScreen } from './screens/SupervisorDashboardScreen';
import { SupervisorReviewScreen } from './screens/SupervisorReviewScreen';
import { SupervisorVerificationQueueScreen } from './screens/SupervisorVerificationQueueScreen';
import { ScreenRoute, UserRole } from './types';

const ROLE_ALLOWED_ROUTES: Record<UserRole, ScreenRoute[]> = {
  CITIZEN: [
    'landing',
    'auth',
    'citizen-dashboard',
    'citizen-submit',
    'citizen-complaints',
    'citizen-detail',
    'citizen-track',
    'citizen-event-pickup',
    'citizen-hotspots',
    'citizen-awareness',
  ],
  DRIVER: ['landing', 'auth', 'driver-tasks', 'driver-detail', 'driver-scan'],
  SUPERVISOR: [
    'landing',
    'auth',
    'supervisor-dashboard',
    'supervisor-queue',
    'supervisor-review',
    'supervisor-verify',
    'supervisor-hotspots',
    'admin-reports',
  ],
  ADMIN: ['landing', 'auth', 'admin-master', 'admin-reports', 'admin-audit', 'admin-hotspots'],
};

const DEFAULT_HOME_BY_ROLE: Record<UserRole, ScreenRoute> = {
  CITIZEN: 'citizen-dashboard',
  DRIVER: 'driver-tasks',
  SUPERVISOR: 'supervisor-dashboard',
  ADMIN: 'admin-master',
};

const AppRouter: React.FC = () => {
  const { route, currentUser, navigate, isBootstrapping, selectedComplaintId } = useApp();

  if (isBootstrapping) {
    return <main role="status" className="p-6">Restoring your session…</main>;
  }

  // Enforce strict RBAC route protection for non-public routes
  const isPublicRoute = route === 'landing' || route === 'auth';
  if (!isPublicRoute) {
    if (!currentUser) {
      return <AuthPortalScreen />;
    }
    const allowed = ROLE_ALLOWED_ROUTES[currentUser.role];
    if (!allowed.includes(route)) {
      return (
        <div className="min-h-screen bg-light-background flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-4 shadow-sm">
            <div className="flex items-center gap-3 text-light-error">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                lock
              </span>
              <h1 className="font-headline text-headline-sm text-navy">
                Access Restricted (403)
              </h1>
            </div>
            <p className="text-body-md text-light-on-surface-variant">
              Your signed-in role (<strong className="text-navy">{currentUser.role}</strong>) is
              not authorized to open this portal.
            </p>
            <button
              type="button"
              onClick={() => navigate(DEFAULT_HOME_BY_ROLE[currentUser.role])}
              className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
            >
              Return to your authorized portal
            </button>
          </div>
        </div>
      );
    }
  }

  switch (route) {
    case 'landing':
      return <PublicLandingScreen />;
    case 'auth':
      return <AuthPortalScreen />;
    case 'citizen-dashboard':
      return <CitizenDashboardScreen />;
    case 'citizen-submit':
      return <SubmitComplaintScreen />;
    case 'citizen-complaints':
      return <MyComplaintsScreen />;
    case 'citizen-detail':
      return <ComplaintDetailScreen />;
    case 'citizen-track':
      return <CitizenVehicleTrackerScreen />;
    case 'citizen-event-pickup':
      return <CitizenEventPickupScreen />;
    case 'citizen-hotspots':
      return <HotspotMapScreen portalMode="citizen" />;
    case 'citizen-awareness':
      return <CitizenAwarenessScreen />;
    case 'driver-tasks':
      return <DriverTaskListScreen />;
    case 'driver-detail':
      return <DriverTaskDetailScreen key={selectedComplaintId} />;
    case 'driver-scan':
      return <DriverQrScannerScreen />;
    case 'supervisor-dashboard':
      return <SupervisorDashboardScreen />;
    case 'supervisor-queue':
      return <SupervisorComplaintQueueScreen />;
    case 'supervisor-review':
      return <SupervisorReviewScreen />;
    case 'supervisor-verify':
      return <SupervisorVerificationQueueScreen />;
    case 'supervisor-hotspots':
      return <HotspotMapScreen portalMode="supervisor" />;
    case 'admin-master':
      return <AdminMasterDataScreen />;
    case 'admin-reports':
      return <AdminReportsScreen />;
    case 'admin-audit':
      return <AdminAuditLogScreen />;
    case 'admin-hotspots':
      return <HotspotMapScreen portalMode="admin" />;
    default:
      return <PublicLandingScreen />;
  }
};

export default function App() {
  return (
    <AppProvider>
      <PortalDataStatus />
      <NotificationToast />
      <AppRouter />
    </AppProvider>
  );
}

function PortalDataStatus() {
  const { startupError } = useApp();
  return startupError ? <p role="alert" className="p-4 text-light-error">{startupError}</p> : null;
}
