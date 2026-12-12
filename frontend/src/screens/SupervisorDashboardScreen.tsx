import React, { useState } from 'react';
import { StaffSidebarShell } from '../components/StaffSidebarShell';
import { StatusBadge, WasteTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';

export const SupervisorDashboardScreen: React.FC = () => {
  const {
    complaints,
    eventRequests,
    users,
    approveEventVehicle,
    declineEventVehicle,
    navigate,
    t,
  } = useApp();

  const activeDrivers = users.filter(user => user.role === 'DRIVER' && user.status === 'ACTIVE');
  const [pickupDrivers, setPickupDrivers] = useState<Record<string, string>>({});
  const [pickupReasons, setPickupReasons] = useState<Record<string, string>>({});
  const [pickupError, setPickupError] = useState('');
  const [busyPickup, setBusyPickup] = useState<string | null>(null);

  const submittedCount = complaints.filter((c) => c.status === 'SUBMITTED').length;
  const underReviewCount = complaints.filter((c) => c.status === 'UNDER_REVIEW').length;
  const inProgressCount = complaints.filter(
    (c) => c.status === 'ASSIGNED' || c.status === 'IN_PROGRESS'
  ).length;
  const pendingVerifyList = complaints.filter((c) => c.status === 'PENDING_VERIFICATION');
  const resolvedCount = complaints.filter((c) => c.status === 'RESOLVED').length;

  const priorityOrder = { High: 0, Medium: 1, Low: 2 };
  const priorityCases = complaints.filter(
    (c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW' || c.status === 'ASSIGNED'
  ).sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  const updatePickup = async (id: string, action: () => Promise<void>) => {
    setBusyPickup(id);
    setPickupError('');
    try {
      await action();
    } catch (error: unknown) {
      setPickupError((error as { response?: { data?: { message?: string } } }).response?.data?.message
        ?? 'Could not update the pickup request.');
    } finally {
      setBusyPickup(null);
    }
  };

  return (
    <StaffSidebarShell
      mode="supervisor"
      activeRoute="supervisor-dashboard"
      title={t('ops_title')}
      subtitle={t('ops_sub')}
      headerActions={
        <button
          type="button"
          onClick={() => navigate('supervisor-queue')}
          className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container whitespace-nowrap shrink-0"
        >
          {t('open_queue')}
        </button>
      }
    >
      {/* Operational KPI Strip */}
      <section
        aria-label="Operational queue metrics"
        className="grid grid-cols-2 md:grid-cols-5 gap-4 items-stretch"
      >
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t('kpi_new')}
          </span>
          <span className="font-headline text-headline-lg text-navy tabular-nums">
            {submittedCount}
          </span>
          <span className="text-body-sm text-light-primary">{t('st_SUBMITTED')}</span>
        </div>

        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t('kpi_unassigned')}
          </span>
          <span className="font-headline text-headline-lg text-navy tabular-nums">
            {underReviewCount}
          </span>
          <span className="text-body-sm text-light-on-surface-variant">{t('st_UNDER_REVIEW')}</span>
        </div>

        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t('kpi_progress')}
          </span>
          <span className="font-headline text-headline-lg text-warning tabular-nums">
            {inProgressCount}
          </span>
          <span className="text-body-sm text-light-on-surface-variant">{t('kpi_field')}</span>
        </div>

        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t('kpi_pending')}
          </span>
          <span className="font-headline text-headline-lg text-warning tabular-nums">
            {pendingVerifyList.length}
          </span>
          <span className="text-body-sm text-warning">{t('kpi_evidence')}</span>
        </div>

        <div className="col-span-2 md:col-span-1 rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Resolved complaints
          </span>
          <span className="font-headline text-headline-lg text-success tabular-nums">
            {resolvedCount}
          </span>
          <span className="text-body-sm text-success">{t('kpi_verified')}</span>
        </div>
      </section>

      {/* Actionable Queues Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg text-navy">{t('sec_priority')}</h2>
            <button
              type="button"
              onClick={() => navigate('supervisor-queue')}
              className="text-label-md text-light-primary hover:underline font-label"
            >
              {t('view_all')}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th
                    scope="col"
                    className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant"
                  >
                    {t('th_ref')}
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant"
                  >
                    {t('th_cat')}
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant"
                  >
                    {t('th_ward')}
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant"
                  >
                    {t('th_status')}
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant text-right"
                  >
                    {t('th_action')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {priorityCases.map((c) => (
                  <tr key={c.id} className="hover:bg-light-surface-container-low/50">
                    <td className="px-3 py-3 font-mono text-mono-sm text-navy tabular-nums whitespace-nowrap">
                      {c.reference}
                    </td>
                    <td className="px-3 py-3 text-body-md text-light-on-surface">
                      {c.categoryLabel}
                    </td>
                    <td className="px-3 py-3 text-body-md text-light-on-surface-variant">
                      {c.ward.split(' — ')[0]} · {c.area}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={c.status} showIcon={false} />
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigate('supervisor-review', { complaintId: c.id })}
                        className="text-label-md text-light-primary hover:underline font-label"
                      >
                        {c.status === 'SUBMITTED' ? t('act_review') : t('act_assign')}
                      </button>
                    </td>
                  </tr>
                ))}
                {priorityCases.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-6 text-center text-body-md text-light-on-surface-variant"
                    >
                      {t('allAssignedMsg')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-navy">{t('sec_verify')}</h2>
          <p className="text-body-sm text-light-on-surface-variant">
            {t('driversEvidencePending')} <strong className="text-navy tabular-nums">{pendingVerifyList.length}</strong>
          </p>
          <div className="flex flex-col gap-3">
            {pendingVerifyList.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="rounded bg-light-surface-container-low border border-light-outline-variant p-3 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-navy tabular-nums">
                    {item.reference}
                  </span>
                  <StatusBadge status={item.status} showIcon={false} />
                </div>
                <p className="text-body-md text-light-on-surface font-semibold">
                  {item.categoryLabel} · {item.area}
                </p>
                <p className="text-body-sm text-light-on-surface-variant">
                  {t('driverLabel')} {item.assignedDriverName || 'Driver'} ·{' '}
                  {item.assignedVehicle || '—'}
                </p>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              navigate('supervisor-verify', {
                complaintId: pendingVerifyList[0]?.id,
              })
            }
            className="mt-auto w-full inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
          >
            {t('btn_verify_q')}
          </button>
        </section>
      </div>

      {/* Area Event / Program Vehicle Requests */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-title text-title-lg text-navy">
              {t('supEventRequestsTitle')}
            </h2>
            <p className="text-body-sm text-light-on-surface-variant">
              {t('supEventRequestsSub')}
            </p>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm tabular-nums">
            {eventRequests.filter((e) => e.status === 'REQUESTED').length} {t('pendingSuffix')}
          </span>
        </div>

        {pickupError && <p role="alert">{pickupError}</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant">
                  {t('th_ref')}
                </th>
                <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant">
                  {t('thEventAddress')}
                </th>
                <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant">
                  {t('wasteTypeLabel')}
                </th>
                <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant">
                  {t('thAreaVehicle')}
                </th>
                <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant">
                  {t('th_status')}
                </th>
                <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                  {t('th_action')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {eventRequests.map((evt) => {
                const driverId = pickupDrivers[evt.id]
                  ?? activeDrivers.find(driver => driver.vehicleNumber === evt.assignedVehicleReg)?.id
                  ?? '';
                const reason = pickupReasons[evt.id] ?? '';
                return (
                <tr key={evt.id} className="hover:bg-light-surface-container-low/50">
                  <td className="px-3 py-3 font-mono text-mono-sm text-navy whitespace-nowrap">
                    {evt.reference}
                  </td>
                  <td className="px-3 py-3 text-body-md">
                    <p className="font-semibold text-navy">{evt.eventName}</p>
                    <p className="text-body-sm text-light-on-surface-variant">
                      {evt.ward.split(' — ')[0]} · {evt.areaAddress} ({evt.eventDate})
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <WasteTypeBadge wasteType={evt.wasteType} />
                  </td>
                  <td className="px-3 py-3 font-mono text-mono-sm text-navy whitespace-nowrap">
                    {evt.assignedVehicleReg}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
                        evt.status === 'DISPATCH_APPROVED'
                          ? 'bg-light-secondary-container text-light-on-secondary-container'
                          : evt.status === 'COMPLETED'
                          ? 'bg-success-container text-on-success-container'
                          : evt.status === 'DECLINED'
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {t(`evt_${evt.status}`)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    {evt.status === 'REQUESTED' ? (
                      <div className="flex flex-col items-end gap-2">
                        <select aria-label={`Driver for pickup ${evt.reference}`} value={driverId}
                          onChange={e => setPickupDrivers(prev => ({ ...prev, [evt.id]: e.target.value }))}>
                          <option value="">Select driver</option>
                          {activeDrivers.map(driver => <option key={driver.id} value={driver.id}>{driver.name}</option>)}
                        </select>
                        <button type="button" disabled={!driverId || busyPickup !== null}
                          onClick={() => void updatePickup(evt.id, () => approveEventVehicle(evt.id, evt.assignedVehicleReg, driverId))}
                          className="rounded bg-success px-2.5 py-1 text-on-success disabled:opacity-50">
                          {t('approveDispatchBtn')}
                        </button>
                        <input aria-label={`Decline reason for pickup ${evt.reference}`} placeholder="Decline reason"
                          value={reason} maxLength={500}
                          onChange={e => setPickupReasons(prev => ({ ...prev, [evt.id]: e.target.value }))} />
                        <button type="button" disabled={reason.trim().length < 3 || busyPickup !== null}
                          onClick={() => void updatePickup(evt.id, () => declineEventVehicle(evt.id, reason.trim()))}
                          className="rounded border border-light-error px-2.5 py-1 text-light-error disabled:opacity-50">
                          {t('declineBtn')}
                        </button>
                      </div>
                    ) : (
                      <span className="text-body-sm text-light-on-surface-variant">
                        {evt.assignedDriverName || '—'}
                      </span>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </StaffSidebarShell>
  );
};
