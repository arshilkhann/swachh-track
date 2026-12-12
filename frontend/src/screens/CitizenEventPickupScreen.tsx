import React, { useEffect, useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { WasteTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { WASTE_TYPE_OPTIONS } from '../data/seedData';
import { EventPickupRequest, WasteType } from '../types';

export const CitizenEventPickupScreen: React.FC = () => {
  const {
    currentUser,
    wards,
    vehicles,
    eventRequests,
    getAreaVehicleForWard,
    requestEventVehicle,
    t,
  } = useApp();

  const defaultWard = wards[0] ? `${wards[0].code} — ${wards[0].name}` : 'Ward 04 — Panchavati';
  const [ward, setWard] = useState(defaultWard);
  const [areaAddress, setAreaAddress] = useState('Plot 14, Near Ramkund Gate, Panchavati');
  const [eventName, setEventName] = useState('');
  const [eventDate, setEventDate] = useState('2026-12-07');
  const [timeWindow, setTimeWindow] = useState('18:00 – 20:00 IST (Evening)');
  const [guestScale, setGuestScale] =
    useState<EventPickupRequest['guestScale']>('Medium (50–200 guests)');
  const [wasteType, setWasteType] = useState<WasteType>('WET');
  const [notes, setNotes] = useState('');

  const areaVehicleInfo = getAreaVehicleForWard(ward);
  const [selectedVehicleReg, setSelectedVehicleReg] = useState(areaVehicleInfo.vehicleReg);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    const info = getAreaVehicleForWard(ward);
    setSelectedVehicleReg(info.vehicleReg);
  }, [ward]);

  const myRequests = eventRequests.filter((r) =>
    currentUser?.role === 'CITIZEN'
      ? r.citizenId === currentUser.id || r.citizenId === 'usr-citizen-1'
      : true
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName.trim() || !areaAddress.trim() || !eventDate) {
      setFormError('Please provide the event name, date, and venue address.');
      return;
    }
    setFormError(null);
    try {
      const created = await requestEventVehicle({
        eventName,
        eventDate,
        timeWindow,
        guestScale,
        wasteType,
        ward,
        areaAddress,
        vehicleReg: selectedVehicleReg,
        notes,
      });
      setSubmittedRef(created.reference);
      setEventName('');
      setNotes('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      setFormError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? 'Failed to request vehicle. Please try again.'
      );
    }
  };

  const statusBadge = (status: EventPickupRequest['status']) => {
    switch (status) {
      case 'DISPATCH_APPROVED':
        return 'bg-light-secondary-container text-light-on-secondary-container';
      case 'COMPLETED':
        return 'bg-success-container text-on-success-container';
      case 'DECLINED':
        return 'bg-light-error-container text-light-on-error-container';
      default:
        return 'bg-warning-container text-on-warning-container';
    }
  };

  return (
    <MobilePortalShell
      portal="citizen"
      title={t('eventPickupTitle')}
      subtitle={t('eventSubtitle')}
      backRoute="citizen-dashboard"
      backLabel={t('backToDashboard')}
      activeTab="event"
      showBottomNav={false}
    >
      {submittedRef && (
        <section
          role="status"
          className="rounded bg-success-container border border-success/30 p-4 flex flex-col gap-2"
        >
          <div className="flex items-start gap-2">
            <span
              className="material-symbols-outlined text-on-success-container text-title-lg shrink-0"
              aria-hidden="true"
            >
              check_circle
            </span>
            <div>
              <h2 className="font-title text-title-md text-on-success-container">
                {t('eventSuccessTitle')}
              </h2>
              <p className="text-body-sm text-on-success-container">
                {t('referenceLabel')}: <strong className="font-mono">{submittedRef}</strong>
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Request Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-6 rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3.5 shadow-sm"
        noValidate
      >
        <div>
          <h1 className="font-title text-title-lg text-navy">
            {t('eventFormTitle')}
          </h1>
          <p className="text-body-sm text-light-on-surface-variant">
            {t('eventFormDesc')}
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded bg-light-error-container border border-light-error/30 p-3 text-body-sm text-light-on-error-container"
          >
            {formError}
          </div>
        )}

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface">
            {t('eventNameLabel')}
          </span>
          <input
            type="text"
            value={eventName}
            onChange={(e) => setEventName(e.target.value)}
            placeholder={t('eventNamePlaceholder')}
            required
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">{t('eventDateLabel')}</span>
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 text-body-md text-light-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">{t('pickupWindowLabel')}</span>
            <select
              value={timeWindow}
              onChange={(e) => setTimeWindow(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 text-body-md text-light-on-surface"
            >
              <option value="08:00 – 10:00 IST (Morning)">08:00 – 10:00</option>
              <option value="14:00 – 16:00 IST (Afternoon)">14:00 – 16:00</option>
              <option value="18:00 – 20:00 IST (Evening)">18:00 – 20:00</option>
              <option value="21:30 – 23:00 IST (Night)">21:30 – 23:00</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">{t('wardAreaReqLabel')}</span>
            <select
              value={ward}
              onChange={(e) => setWard(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 text-body-md text-light-on-surface"
            >
              {wards.map((w) => {
                const label = `${w.code} — ${w.name}`;
                return (
                  <option key={w.id} value={label}>
                    {label}
                  </option>
                );
              })}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">{t('expectedCrowdLabel')}</span>
            <select
              value={guestScale}
              onChange={(e) =>
                setGuestScale(e.target.value as EventPickupRequest['guestScale'])
              }
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 text-body-md text-light-on-surface"
            >
              <option value="Small (< 50 guests)">&lt; 50</option>
              <option value="Medium (50–200 guests)">50–200</option>
              <option value="Large (200+ guests)">200+</option>
            </select>
          </label>
        </div>

        {/* Auto-matched Area Vehicle Card */}
        <div className="rounded bg-light-secondary-container/60 border border-light-primary/20 p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-sm text-navy flex items-center gap-1.5">
              <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                local_shipping
              </span>
              <span>{t('assignedAreaVehLabel')}</span>
            </span>
            <span className="font-mono text-mono-sm text-light-primary font-semibold">
              {selectedVehicleReg}
            </span>
          </div>
          <p className="text-body-sm text-light-on-surface-variant">
            {ward.split(' — ')[0]}: <strong>{areaVehicleInfo.vehicleType}</strong> ·{' '}
            <strong>{areaVehicleInfo.driverName}</strong>
          </p>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-light-on-surface-variant">
              {t('changePrefVehLabel')}
            </span>
            <select
              value={selectedVehicleReg}
              onChange={(e) => setSelectedVehicleReg(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-sm text-navy font-mono"
            >
              {vehicles
                .filter((v) => v.status === 'Active')
                .map((v) => (
                  <option key={v.id} value={v.registration}>
                    {v.registration} — {v.type} ({v.zone})
                  </option>
                ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">
            {t('primaryWasteTypeReq')} {t('wasteTypeLabel')} *
          </span>
          <select
            value={wasteType}
            onChange={(e) => setWasteType(e.target.value as WasteType)}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 text-body-md text-light-on-surface"
          >
            {WASTE_TYPE_OPTIONS.map((wt) => (
              <option key={wt.value} value={wt.value}>
                {t(`wt_${wt.value}`)}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-light-on-surface-variant">
            {t(`wt_${wasteType}_desc`)} · <strong>{t(`wt_${wasteType}_freq`)}</strong>
          </span>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">
            {t('venueAddressReq')}
          </span>
          <input
            type="text"
            value={areaAddress}
            onChange={(e) => setAreaAddress(e.target.value)}
            placeholder={t('venueAddressPlaceholder')}
            required
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">
            {t('pickupNotesOpt')}
          </span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('pickupNotesPlaceholder')}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
          />
        </label>

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            local_shipping
          </span>
          <span>{t('submitVehReqBtn')}</span>
        </button>
      </form>

      {/* Submitted Event Requests */}
      <section className="lg:col-span-6 flex flex-col gap-3">
        <h2 className="font-title text-title-lg text-navy">
          {t('myEventRequestsTitle')} ({myRequests.length})
        </h2>
        {myRequests.map((req) => (
          <article
            key={req.id}
            className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-2.5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-light-outline">{req.reference}</span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${statusBadge(
                  req.status
                )}`}
              >
                {req.status}
              </span>
            </div>
            <div>
              <h3 className="font-title text-title-md text-navy">{req.eventName}</h3>
              <p className="text-body-sm text-light-on-surface-variant">{req.areaAddress}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <WasteTypeBadge wasteType={req.wasteType} />
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-light-surface-container text-navy">
                {req.assignedVehicleReg}
              </span>
              <span className="text-body-sm text-light-on-surface-variant">
                {req.eventDate} · {req.timeWindow}
              </span>
            </div>
            {req.assignedDriverName && (
              <p className="text-body-sm text-light-on-surface-variant">
                {t('assignedDriverLabel')} <strong className="text-navy">{req.assignedDriverName}</strong>
              </p>
            )}
            {req.declineReason && (
              <p className="text-body-sm text-light-error">
                {t('declineNoteLabel')} {req.declineReason}
              </p>
            )}
          </article>
        ))}
      </section>
      </div>
    </MobilePortalShell>
  );
};
