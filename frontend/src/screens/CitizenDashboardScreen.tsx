import React, { useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { StatusBadge, WasteTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { NMC_DIVISIONS } from '../types';

export const CitizenDashboardScreen: React.FC = () => {
  const {
    currentUser,
    complaints,
    schedules,
    notifications,
    markNotificationRead,
    eventRequests,
    detectedHotspots,
    navigate,
    t,
  } = useApp();

  const citizenComplaints = complaints.filter((c) =>
    currentUser?.role === 'CITIZEN' ? c.citizenId === currentUser.id || c.citizenId === 'usr-citizen-1' : true
  );

  const openCount = citizenComplaints.filter(
    (c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW' || c.status === 'ASSIGNED'
  ).length;
  const inProgressCount = citizenComplaints.filter(
    (c) => c.status === 'IN_PROGRESS' || c.status === 'PENDING_VERIFICATION'
  ).length;
  const resolvedCount = citizenComplaints.filter((c) => c.status === 'RESOLVED').length;

  const [scheduleId, setScheduleId] = useState('');
  const [division, setDivision] = useState<string>('');
  const activeSchedules = schedules.filter(schedule => schedule.status === 'ACTIVE' && schedule.division === division);
  const primarySchedule = activeSchedules.find(schedule => schedule.id === scheduleId) ?? activeSchedules[0];
  const recentComplaints = citizenComplaints.slice(0, 3);
  const displayName = currentUser?.name || 'Citizen';

  const latestNearbyAlert = notifications.find(
    (n) => n.recipientRole === 'CITIZEN' && n.category === 'VEHICLE_NEARBY' && !n.read
  );


  return (
    <MobilePortalShell
      portal="citizen"
      title={t('appBrand')}
      subtitle={t('portalSub')}
      activeTab="dashboard"
    >
      {/* Real-Time Vehicle Proximity Alert */}
      {latestNearbyAlert && (
        <section
          role="status"
          className={`rounded border p-3.5 flex items-start justify-between gap-3 shadow-sm ${
            latestNearbyAlert.severity === 'success'
              ? 'bg-success-container border-success/40 text-on-success-container'
              : 'bg-warning-container border-warning/40 text-on-warning-container'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-title-lg shrink-0 mt-0.5" aria-hidden="true">
              notifications_active
            </span>
            <div className="min-w-0">
              <p className="font-title text-title-sm">
                {latestNearbyAlert.title}
              </p>
              <p className="text-body-sm mt-0.5">
                {latestNearbyAlert.message}
              </p>
              <div className="flex items-center gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (latestNearbyAlert) markNotificationRead(latestNearbyAlert.id);
                    navigate('citizen-track');
                  }}
                  className="px-2.5 py-1 rounded bg-navy text-on-navy font-label text-label-sm hover:bg-navy-container"
                >
                  {t('trackLiveVanBtn')}
                </button>
                {latestNearbyAlert && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(latestNearbyAlert.id)}
                    className="text-label-sm font-label underline opacity-90"
                  >
                    {t('dismiss')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Welcome & Primary Action */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm">
        <div>
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-md text-navy">
            {t('welcome')}, {displayName}
          </h2>
          <p className="text-body-md text-light-on-surface-variant">{t('welcomeSub')}</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('citizen-submit')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors shrink-0"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            add_circle
          </span>
          <span>{t('reportCta')}</span>
        </button>
      </section>

      {/* Main Responsive Web Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Complaint Summary KPIs */}
          <section aria-label="Your complaint summary" className="grid grid-cols-3 gap-4 items-stretch">
            <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {t('kpiOpen')}
              </span>
              <span className="font-headline text-headline-md text-navy tabular-nums">
                {openCount}
              </span>
            </div>
            <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {t('kpiProg')}
              </span>
              <span className="font-headline text-headline-md text-warning tabular-nums">
                {inProgressCount}
              </span>
            </div>
            <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {t('kpiDone')}
              </span>
              <span className="font-headline text-headline-md text-success tabular-nums">
                {resolvedCount}
              </span>
            </div>
          </section>

          {/* Recent Complaints */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg text-navy">{t('recentHeading')}</h2>
              <button
                type="button"
                onClick={() => navigate('citizen-complaints')}
                className="text-label-md text-light-primary hover:underline font-label"
              >
                {t('viewAll')} ({citizenComplaints.length})
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recentComplaints.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigate('citizen-detail', { complaintId: c.id })}
                  className="w-full text-left rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-2.5 hover:border-light-primary transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                      {c.reference}
                    </span>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2 w-full">
                    <h3 className="font-title text-title-md text-light-on-surface">{c.title}</h3>
                    <WasteTypeBadge wasteType={c.wasteType} />
                  </div>
                  <p className="text-body-sm text-light-on-surface-variant">
                    {c.ward.split(' — ')[0]} · {c.area} ·{' '}
                    {c.status === 'RESOLVED' ? t('feedbackEligible') : c.submittedDateShort}
                  </p>
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Scheduled Garbage Collection + Citilinc-style Live Tracking */}
            <section
              aria-label="Scheduled garbage collection"
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-3 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="material-symbols-outlined text-light-primary text-title-lg"
                    aria-hidden="true"
                  >
                    schedule
                  </span>
                  <h2 className="font-title text-title-md text-navy">{t('schedTitle')}</h2>
                </div>
              </div>
              <label className="flex flex-col gap-1">
                NMC division
                <select value={division} onChange={event => { setDivision(event.target.value); setScheduleId(""); }}>
                  <option value="">Choose a division</option>
                  {NMC_DIVISIONS.map(item => <option key={item}>{item}</option>)}
                </select>
              </label>
              {primarySchedule ? (
                <>
                  <label className="flex flex-col gap-1">
                    Pickup area and schedule
                    <select value={primarySchedule.id} onChange={event => setScheduleId(event.target.value)}>
                      {activeSchedules.map(schedule => (
                        <option key={schedule.id} value={schedule.id}>
                          {schedule.wardArea} · {schedule.routeCode} · {schedule.windowIst} IST
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="rounded bg-light-surface-container-low p-3">
                    <p className="font-label text-label-md text-navy">{primarySchedule.wardArea}</p>
                    <p>{primarySchedule.windowIst} IST · {primarySchedule.frequency}</p>
                    <p>{primarySchedule.streams.join(", ")} · {primarySchedule.vehicle}</p>
                  </div>
                </>
              ) : division ? (
                <p role="status">No verified pickup schedules have been published for {division}.</p>
              ) : null}
              <button
                type="button"
                onClick={() => navigate('citizen-track')}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded border border-light-primary text-light-primary bg-light-surface-container-lowest hover:bg-light-secondary-container/40 font-label text-label-md transition-colors"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  location_searching
                </span>
                <span>{t('trackCta')}</span>
              </button>
            </section>

          {/* Request Area Vehicle for Home Event / Program */}
          <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center justify-between gap-3 shadow-sm">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="material-symbols-outlined text-light-primary text-title-md"
                  aria-hidden="true"
                >
                  celebration
                </span>
                <h2 className="font-title text-title-md text-navy truncate">
                  {t('eventPickupTitle')}
                </h2>
              </div>
              <p className="text-body-sm text-light-on-surface-variant mt-0.5">
                {t('eventPickupDesc')} ({eventRequests.length} {t('eventActiveSuffix')}).
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('citizen-event-pickup')}
              className="px-3 py-2 rounded bg-navy text-on-navy font-label text-label-sm hover:bg-navy-container shrink-0"
            >
              {t('bookVanBtn')}
            </button>
          </section>

          {/* Garbage Hotspot Map & Waste Segregation Awareness */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center justify-between gap-3 shadow-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-light-error text-title-md" aria-hidden="true">
                    share_location
                  </span>
                  <h2 className="font-title text-title-sm text-navy truncate">{t('navHotspots')}</h2>
                </div>
                <p className="text-body-sm text-light-on-surface-variant mt-0.5">
                  {detectedHotspots.length} {t('hsClusterLabel')} ({detectedHotspots.filter((h) => h.severity === 'Critical').length}{' '}
                  {t('hsCriticalShort')})
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('citizen-hotspots')}
                className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low text-navy font-label text-label-sm hover:border-light-primary shrink-0"
              >
                {t('openMapBtn')}
              </button>
            </section>

            <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center justify-between gap-3 shadow-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-success text-title-md" aria-hidden="true">
                    eco
                  </span>
                  <h2 className="font-title text-title-sm text-navy truncate">{t('navAwareness')}</h2>
                </div>
                <p className="text-body-sm text-light-on-surface-variant mt-0.5">
                  {t('awareDashDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('citizen-awareness')}
                className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low text-navy font-label text-label-sm hover:border-light-primary shrink-0"
              >
                {t('learnBtn')}
              </button>
            </section>
          </div>
        </div>
      </div>
    </MobilePortalShell>
  );
};
