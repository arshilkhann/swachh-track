import React, { useEffect, useState } from 'react';
import { ResilientImage } from '../components/ResilientImage';
import { StaffSidebarShell } from '../components/StaffSidebarShell';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';

export const SupervisorVerificationQueueScreen: React.FC = () => {
  const {
    complaints,
    selectedComplaintId,
    approveVerification,
    returnVerification,
    navigate,
    t,
  } = useApp();

  const pendingList = complaints.filter((c) => c.status === 'PENDING_VERIFICATION');
  const activeItem =
    pendingList.find((c) => c.id === selectedComplaintId) || pendingList[0] || null;

  const [busy, setBusy] = useState(false);
  const [returnReason, setReturnReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    setReturnReason('');
    setErrorMsg(null);
  }, [activeItem?.id]);

  const handleApprove = async () => {
    if (!activeItem || !activeItem.afterPhotoUrl || busy) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await approveVerification(activeItem.id);
      setToastMsg(
        `Resolution approved. Complaint ${activeItem.reference} is now RESOLVED and citizen feedback is enabled.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? 'Failed to approve. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReturn = async () => {
    if (!activeItem) return;
    if (!returnReason.trim()) {
      setErrorMsg('Please enter a return reason before returning work to the driver.');
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      await returnVerification(activeItem.id, returnReason);
      setReturnReason('');
      setToastMsg(
        `Work returned to driver for ${activeItem.reference}. Status updated to IN_PROGRESS.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? 'Failed to return. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <StaffSidebarShell
      mode="supervisor"
      activeRoute="supervisor-verify"
      title={t('ver_title')}
      subtitle={t('ver_sub')}
      headerActions={
        <span className="px-3 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-md tabular-nums">
          {pendingList.length} {t('awaitingVerifySuffix')}
        </span>
      }
    >
      {toastMsg && (
        <div
          className="rounded bg-success-container p-3 text-on-success-container text-body-sm"
          role="status"
        >
          {toastMsg}
        </div>
      )}

      {pendingList.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {pendingList.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate('supervisor-verify', { complaintId: item.id })}
              className={
                activeItem?.id === item.id
                  ? 'px-3 py-1.5 rounded bg-navy text-on-navy font-mono text-mono-sm'
                  : 'px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-navy font-mono text-mono-sm'
              }
            >
              {item.reference}
            </button>
          ))}
        </div>
      )}

      {activeItem ? (
        <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-light-outline-variant">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-mono-md text-navy tabular-nums">
                  {activeItem.reference}
                </span>
                <StatusBadge status={activeItem.status} showIcon={false} />
              </div>
              <p className="text-body-md text-light-on-surface-variant mt-1">
                {activeItem.categoryLabel} · {activeItem.ward.split(' — ')[0]} ({activeItem.area}) ·{' '}
                {t('driverLabel')} {activeItem.assignedDriverName || 'Driver'} (
                {activeItem.assignedVehicle || '—'})
              </p>
            </div>
          </div>

          {/* Side-by-Side Before & After Geotagged Evidence */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <figure className="flex flex-col gap-2">
              <figcaption className="font-label text-label-md text-light-on-surface-variant">
                {t('fig_before')}
              </figcaption>
              <ResilientImage
                src={activeItem.beforePhotoUrl}
                alt="Before cleanup citizen photo"
                className="w-full h-56 object-cover rounded border border-light-outline-variant"
              />
              <p className="text-body-sm text-light-on-surface-variant font-mono text-mono-sm tabular-nums">
                {activeItem.latitude && activeItem.longitude ? `Complaint GPS: ${activeItem.latitude}, ${activeItem.longitude} · ` : ''}
                {activeItem.submittedAtIst}
              </p>
            </figure>

            <figure className="flex flex-col gap-2">
              <figcaption className="font-label text-label-md text-success">
                {t('fig_after')}
              </figcaption>
              <ResilientImage
                src={activeItem.afterPhotoUrl ?? ""}
                alt="After cleanup driver evidence photo"
                className="w-full h-56 object-cover rounded border border-success/40"
              />
              <p className="text-body-sm text-success font-mono text-mono-sm tabular-nums">
                GPS: {activeItem.latitude || '19.9841'}° N, {activeItem.longitude || '73.7682'}° E ·{' '}
                {activeItem.afterPhotoMeta || (activeItem.afterPhotoUrl ? 'No photo metadata available' : 'No completion photo uploaded')}
              </p>
            </figure>
          </div>

          {activeItem.driverCompletionNote && (
            <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-3 text-body-sm text-light-on-surface">
              <span className="font-label text-navy">{t('driverCompNoteLabel')} </span>
              {activeItem.driverCompletionNote}
            </div>
          )}

          {errorMsg && (
            <p className="text-body-sm text-light-error" role="alert">
              {errorMsg}
            </p>
          )}

          {/* Decision Controls */}
          <div className="pt-4 border-t border-light-outline-variant grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <label className="lg:col-span-6 flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                {t('lbl_return')}
              </span>
              <input
                type="text"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder={t('returnPlaceholder')}
                className="w-full rounded border border-light-outline-variant px-3 py-2.5 text-body-md bg-light-surface-container-lowest"
              />
            </label>
            <div className="lg:col-span-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleReturn}
                disabled={busy || returnReason.trim().length < 3}
                className="px-4 py-2.5 rounded border border-light-error text-light-error font-label text-label-lg hover:bg-light-error-container/30"
              >
                {t('btn_return')}
              </button>
              <button
                type="button"
                onClick={handleApprove}
                disabled={busy || !activeItem.afterPhotoUrl}
                className="px-5 py-2.5 rounded bg-success text-on-success font-label text-label-lg hover:opacity-95"
              >
                {t('btn_approve')}
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-headline-lg text-success">
            verified
          </span>
          <h2 className="font-title text-title-lg text-navy">{t('verifyClearedTitle')}</h2>
          <p className="text-body-md text-light-on-surface-variant">
            {t('verifyClearedDesc')}
          </p>
          <button
            type="button"
            onClick={() => navigate('supervisor-dashboard')}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
          >
            {t('returnToOpsBtn')}
          </button>
        </section>
      )}
    </StaffSidebarShell>
  );
};
