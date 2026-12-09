import React from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { StatusBadge, WasteTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';

export const DriverTaskListScreen: React.FC = () => {
  const { currentUser, complaints, eventRequests, vehicleRoutes, completeEventVehicle, navigate, t } =
    useApp();

  const driverId = currentUser?.role === 'DRIVER' ? currentUser.id : 'usr-drv-104';
  const driverVehicle = currentUser?.vehicleNumber || 'MH-15-GV-4821';
  const driverLabel =
    currentUser?.role === 'DRIVER'
      ? `${currentUser.name} · ${driverVehicle}`
      : 'Santosh P. · MH-15-GV-4821';

  const activeDriverRoute =
    vehicleRoutes.find((r) => r.vehicleReg === driverVehicle) || vehicleRoutes[0];
  const visitedStopsCount =
    activeDriverRoute?.stops.filter((s) => Boolean(s.visitedAtIst)).length ?? 0;
  const totalStopsCount = activeDriverRoute?.stops.length ?? 0;

  const driverEventPickups = eventRequests.filter(
    (evt) =>
      (evt.assignedDriverId === driverId || evt.assignedVehicleReg === driverVehicle) &&
      (evt.status === 'DISPATCH_APPROVED' || evt.status === 'COMPLETED')
  );

  const driverTasks = complaints.filter(
    (c) =>
      c.assignedDriverId === driverId ||
      (driverId === 'usr-drv-104' &&
        (c.status === 'ASSIGNED' ||
          c.status === 'IN_PROGRESS' ||
          c.status === 'PENDING_VERIFICATION'))
  );

  const assignedCount = driverTasks.filter((c) => c.status === 'ASSIGNED').length;
  const inProgressCount = driverTasks.filter((c) => c.status === 'IN_PROGRESS').length;
  const submittedCount = driverTasks.filter(
    (c) => c.status === 'PENDING_VERIFICATION' || c.status === 'RESOLVED'
  ).length;

  const activeTasks = driverTasks.filter(
    (c) =>
      c.status === 'IN_PROGRESS' ||
      c.status === 'ASSIGNED' ||
      c.status === 'PENDING_VERIFICATION'
  );

  return (
    <MobilePortalShell
      portal="driver"
      title={t('driverPortalTitle')}
      subtitle={driverLabel}
      activeTab="tasks"
    >
      {/* Top Summary & Stop QR Check-In Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section aria-label="Assigned task counts" className="lg:col-span-7 grid grid-cols-3 gap-3">
          <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {t('kpiAssigned')}
            </span>
            <span className="font-headline text-headline-md text-navy tabular-nums">
              {assignedCount}
            </span>
          </div>
          <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {t('kpiProg')}
            </span>
            <span className="font-headline text-headline-md text-warning tabular-nums">
              {inProgressCount}
            </span>
          </div>
          <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {t('kpiSub')}
            </span>
            <span className="font-headline text-headline-md text-success tabular-nums">
              {submittedCount}
            </span>
          </div>
        </section>

        {/* Route Stop QR Check-In Shortcut */}
        <section className="lg:col-span-5 rounded bg-navy text-on-navy p-4 flex items-center justify-between gap-3 shadow-sm">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-title-md text-success-container" aria-hidden="true">
                qr_code_scanner
              </span>
              <h2 className="font-title text-title-sm text-on-navy">{t('stopQrTitle')}</h2>
            </div>
            <p className="text-body-sm text-on-navy-container mt-0.5 truncate">
              {activeDriverRoute
                ? `${activeDriverRoute.routeCode} · ${visitedStopsCount}/${totalStopsCount} ${t('areasVerifiedSuffix')}`
                : t('scanPoleHint')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('driver-scan')}
            className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container shrink-0"
          >
            {t('scanStopQrBtn')}
          </button>
        </section>
      </div>

      {/* Active Assigned Tasks */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-sm text-navy">
            {t('driverHeading')}
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-variant">Zone A</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {activeTasks.map((task) => {
          const isInProgress = task.status === 'IN_PROGRESS';
          const isPending = task.status === 'PENDING_VERIFICATION';
          return (
            <article
              key={task.id}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-3 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                  {task.reference}
                </span>
                <StatusBadge status={task.status} />
              </div>
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-title text-title-md text-navy">{task.title}</h2>
                  <WasteTypeBadge wasteType={task.wasteType} />
                </div>
                <p className="text-body-sm text-light-on-surface-variant mt-0.5">
                  {task.ward.split(' — ')[0]} · {task.area} · {t(`prio_${task.priority}`)} {t('prioritySuffix')}
                </p>
              </div>
              <footer className="pt-3 border-t border-light-outline-variant flex items-center justify-between gap-2">
                <span className="text-body-sm text-light-outline tabular-nums">
                  {isInProgress
                    ? t('evidenceRequired')
                    : isPending
                      ? t('awaitingSupReview')
                      : `${t('submittedLabel')}: ${task.submittedDateShort}`}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('driver-detail', { complaintId: task.id })}
                  className={
                    isInProgress
                      ? 'inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container'
                      : 'inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-navy font-label text-label-md hover:bg-light-surface-container-low'
                  }
                >
                  <span>
                    {isInProgress
                      ? t('addEvidenceBtn')
                      : isPending
                        ? t('viewEvidenceBtn')
                        : t('openTaskBtn')}
                  </span>
                  {isInProgress && (
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      arrow_forward
                    </span>
                  )}
                </button>
              </footer>
            </article>
          );
        })}
        </div>

        {activeTasks.length === 0 && (
          <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-6 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-headline-lg text-success">
              task_alt
            </span>
            <p className="font-title text-title-md text-navy">{t('allTasksDone')}</p>
            <p className="text-body-sm text-light-on-surface-variant">
              {t('newAssignmentsHint')}
            </p>
          </div>
        )}
      </section>

      {/* Approved Event / Program Area Vehicle Pickups */}
      {driverEventPickups.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-navy">
            {t('scheduledEventPickups')} ({driverEventPickups.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {driverEventPickups.map((evt) => (
            <article
              key={evt.id}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-2.5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-light-outline">{evt.reference}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                    evt.status === 'COMPLETED'
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-light-secondary-container text-light-on-secondary-container'
                  }`}
                >
                  {evt.status === 'COMPLETED' ? t('collectedBadge') : t('dispatchedBadge')}
                </span>
              </div>
              <div>
                <h3 className="font-title text-title-md text-navy">{evt.eventName}</h3>
                <p className="text-body-sm text-light-on-surface-variant">{evt.areaAddress}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <WasteTypeBadge wasteType={evt.wasteType} />
                <span className="text-body-sm text-light-on-surface-variant">
                  {evt.eventDate} · {evt.timeWindow}
                </span>
              </div>
              {evt.status === 'DISPATCH_APPROVED' && (
                <button
                  type="button"
                  onClick={() => completeEventVehicle(evt.id)}
                  className="mt-1 w-full py-2 px-3 rounded bg-success text-on-success font-label text-label-md hover:opacity-95"
                >
                  {t('markEventCollectedBtn')}
                </button>
              )}
            </article>
          ))}
          </div>
        </section>
      )}
    </MobilePortalShell>
  );
};
