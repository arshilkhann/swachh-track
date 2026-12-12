import { createCheckInTagApi } from '../api/operations';
import { generateStopQrDataUrl } from '../utils/qrHelper';
import React, { useEffect, useState } from 'react';
import { ResilientImage } from '../components/ResilientImage';
import { StaffSidebarShell } from '../components/StaffSidebarShell';
import { StatusBadge, WasteTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { PriorityLevel } from '../types';

export const SupervisorReviewScreen: React.FC = () => {
  const {
    complaints,
    users,
    vehicles,
    selectedComplaintId,
    navigate,
    assignComplaint,
    reviewComplaint,
    rejectComplaint,
    t,
  } = useApp();

  const complaint =
    complaints.find((c) => c.id === selectedComplaintId) ||
    complaints.find((c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW') ||
    undefined;

  const drivers = users.filter((u) => u.role === 'DRIVER');
  const activeDrivers = drivers.filter((d) => d.status === 'ACTIVE');
  const activeVehicles = vehicles.filter((v) => v.status === 'Active');

  const [priority, setPriority] = useState<PriorityLevel>(complaint?.priority || 'Medium');
  const [driverId, setDriverId] = useState<string>(
    complaint?.assignedDriverId || activeDrivers[0]?.id || ''
  );
  const [vehicleId, setVehicleId] = useState<string>(
    vehicles.find((v) => v.registration === complaint?.assignedVehicle)?.id ?? activeVehicles[0]?.id ?? ''
  );
  const [tag, setTag] = useState<{ taskId: string; url: string } | null>(null);
  const [tagLat, setTagLat] = useState('');
  const [tagLng, setTagLng] = useState('');
  const [tagError, setTagError] = useState('');
  const [tagLoading, setTagLoading] = useState(false);
  const [internalNote, setInternalNote] = useState('');
  const [reassignmentReason, setReassignmentReason] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);
  const [assignmentError, setAssignmentError] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [assignMessage, setAssignMessage] = useState<string | null>(null);
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);

  useEffect(() => {
    if (complaint) {
      setPriority(complaint.priority);
      setDriverId(complaint.assignedDriverId || activeDrivers[0]?.id || '');
      setVehicleId(vehicles.find((v) => v.registration === complaint.assignedVehicle)?.id ?? activeVehicles[0]?.id ?? '');
      setTag(null);
      setTagError('');
      setTagLat(complaint.latitude ?? '');
      setTagLng(complaint.longitude ?? '');
      setInternalNote(complaint.internalNotes ?? '');
      setReassignmentReason('');
      setAssignmentError(false);
      setAssignMessage(null);
      setRejectError(null);
    }
  }, [complaint?.id]);

  if (!complaint) return (
    <StaffSidebarShell mode="supervisor" activeRoute="supervisor-review" title="Review & Assign" subtitle="">
      <p role="status">No complaint is selected for review.</p>
      <button type="button" onClick={() => navigate('supervisor-queue')}>Open complaint queue</button>
    </StaffSidebarShell>
  );

  const canReview = complaint.status === 'SUBMITTED' || complaint.status === 'UNDER_REVIEW';
  const isReassignment = complaint.status === 'ASSIGNED' || complaint.status === 'IN_PROGRESS';
  const busy = isReviewing || isAssigning || isRejecting;

  const createTag = async () => {
    setTagLoading(true);
    setTagError('');
    try {
      const code = await createCheckInTagApi(complaint.id, Number(tagLat), Number(tagLng));
      setTag({ taskId: complaint.id, url: await generateStopQrDataUrl(code) });
    } catch (error: unknown) {
      setTagError((error as { response?: { data?: { message?: string } } }).response?.data?.message
        ?? 'Could not generate the task QR.');
    } finally {
      setTagLoading(false);
    }
  };

  const handleReview = async () => {
    setIsReviewing(true);
    setAssignmentError(false);
    try {
      await reviewComplaint(complaint.id, priority, internalNote.trim() || undefined);
      setAssignMessage('Review saved.');
    } catch (error: unknown) {
      setAssignmentError(true);
      setAssignMessage((error as { response?: { data?: { message?: string } } }).response?.data?.message
        ?? 'Could not save the review.');
    } finally {
      setIsReviewing(false);
    }
  };

  const getDriverActiveCount = (id: string) =>
    complaints.filter(
      (c) =>
        c.assignedDriverId === id &&
        (c.status === 'ASSIGNED' || c.status === 'IN_PROGRESS')
    ).length;

  const handleAssign = async () => {
    const selectedDriver = drivers.find((d) => d.id === driverId);
    if (!selectedDriver) return;
    setIsAssigning(true);
    setAssignmentError(false);
    try {
      const selectedVehicle = vehicles.find((v) => v.id === vehicleId);
      await assignComplaint(complaint.id, { priority, driverId, vehicleId, reason: reassignmentReason.trim() || undefined });
      setTag(null);
      setAssignMessage(
        `Assigned to ${selectedDriver.name} (${selectedVehicle?.registration ?? vehicleId}). Status updated to ASSIGNED.`
      );
    } catch (err: unknown) {
      setAssignmentError(true);
      setAssignMessage(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? 'Failed to assign complaint.'
      );
    } finally {
      setIsAssigning(false);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      setRejectError('A mandatory citizen-visible rejection reason is required.');
      return;
    }
    setRejectError(null);
    setIsRejecting(true);
    try {
      await rejectComplaint(complaint.id, rejectReason);
      setRejectReason('');
    } catch (err: unknown) {
      setRejectError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? 'Failed to reject complaint.'
      );
    } finally {
      setIsRejecting(false);
    }
  };

  return (
    <StaffSidebarShell
      mode="supervisor"
      activeRoute="supervisor-review"
      title={complaint.reference}
      headerLeft={
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('supervisor-queue')}
            className="p-1.5 rounded border border-light-outline-variant text-navy hover:bg-light-surface-container-low shrink-0"
            aria-label={t('back')}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-headline text-headline-md text-navy tabular-nums">
                {complaint.reference}
              </h1>
              <StatusBadge status={complaint.status} showIcon={false} />
            </div>
            <p className="text-body-sm text-light-on-surface-variant truncate">
              {t('submittedLabel')}: {complaint.citizenName} · {complaint.submittedAtIst}
            </p>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Complaint Evidence & Details */}
        <section className="lg:col-span-7 rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-navy">{t('sec_report')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-body-md">
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant">
                {t('lbl_cat')}
              </p>
              <p className="font-semibold text-navy">{complaint.categoryLabel}</p>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant">
                {t('wasteTypeLabel')}
              </p>
              <div className="mt-0.5">
                <WasteTypeBadge wasteType={complaint.wasteType} />
              </div>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant">
                {t('lbl_ward')}
              </p>
              <p className="font-semibold text-navy">
                {complaint.ward.split(' — ')[0]} · {complaint.area}
              </p>
            </div>
          </div>
          <p className="text-body-md text-light-on-surface-variant">{complaint.description}</p>
          <ResilientImage
            src={complaint.beforePhotoUrl}
            alt="Citizen uploaded photo of waste complaint"
            className="w-full h-64 object-cover rounded border border-light-outline-variant"
          />
          {complaint.latitude && complaint.longitude && (
            <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              GPS: {complaint.latitude}° N, {complaint.longitude}° E · {complaint.beforePhotoName}
            </p>
          )}
        </section>

        {/* Right: Assignment Panel & Rejection Control */}
        <section className="lg:col-span-5 flex flex-col gap-5">
          {/* Assignment Panel */}
          <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 shadow-sm">
            <h2 className="font-title text-title-lg text-navy">{t('sec_assign')}</h2>

            {assignMessage && (
              <div
                className="rounded bg-success-container p-3 text-on-success-container text-body-sm"
                role={assignmentError ? 'alert' : 'status'}
              >
                {assignMessage}
              </div>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                {t('lbl_prio')}
              </span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
              >
                <option value="Medium">{t('prio_Medium')}</option>
                <option value="High">{t('prio_High')}</option>
                <option value="Low">{t('prio_Low')}</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                {t('lbl_driver')}
              </span>
              <select
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
                className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
              >
                {drivers.map((d) => {
                  const taskCount = getDriverActiveCount(d.id);
                  const isInactive = d.status !== 'ACTIVE';
                  return (
                    <option key={d.id} value={d.id} disabled={isInactive}>
                      {d.name} ({d.driverCode || 'DRV'}) —{' '}
                      {isInactive
                        ? t('inactiveOnLeave')
                        : `${t('availableLabel')} (${taskCount} ${t('activeTasksLabel')})`}
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                {t('lbl_vehicle')}
              </span>
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
              >
                {vehicles.map((v) => (
                  <option
                    key={v.id}
                    value={v.id}
                    disabled={v.status !== 'Active'}
                  >
                    {v.registration} — {v.type} ({v.status})
                  </option>
                ))}
              </select>
            </label>

            {canReview && (
              <label className="flex flex-col gap-1">
                Internal review note
                <textarea value={internalNote} maxLength={1000} onChange={e => setInternalNote(e.target.value)} />
              </label>
            )}
            {canReview && (
              <button type="button" disabled={busy} onClick={handleReview} className="rounded border px-4 py-2">
                {isReviewing ? 'Saving review…' : 'Save review'}
              </button>
            )}
            {isReassignment && (
              <label className="flex flex-col gap-1">
                Reassignment reason
                <input value={reassignmentReason} maxLength={500} onChange={e => setReassignmentReason(e.target.value)} />
              </label>
            )}
            <button
              type="button"
              onClick={handleAssign}
              disabled={busy || (!canReview && !isReassignment) || !driverId || !vehicleId || (isReassignment && reassignmentReason.trim().length < 3)}
              className="w-full py-2.5 px-4 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50"
            >
              {isAssigning ? 'Assigning…' : t('btn_confirm')}
            </button>
          </div>

          {complaint.status === 'ASSIGNED' && (
            <section className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-5">
              <h2 className="font-title">Task check-in QR</h2>
              <p>Confirm the stop coordinates, then download and post this tag at the cleanup site.</p>
              <div className="my-2 flex flex-wrap gap-2">
                <label>Stop latitude <input type="number" step="any" value={tagLat} onChange={event => { setTag(null); setTagLat(event.target.value); }} /></label>
                <label>Stop longitude <input type="number" step="any" value={tagLng} onChange={event => { setTag(null); setTagLng(event.target.value); }} /></label>
              </div>
              <button type="button" disabled={tagLoading || !tagLat.trim() || !tagLng.trim()} onClick={() => void createTag()}
                className="rounded bg-light-primary px-4 py-2 text-light-on-primary disabled:opacity-50">Generate task QR</button>
              {tagError && <p role="alert">{tagError}</p>}
              {tag?.taskId === complaint.id && (
                <div className="mt-2">
                  <img src={tag.url} alt={`Check-in QR for ${complaint.reference}`} width={240} height={240} />
                  <a href={tag.url} download={`${complaint.reference}-check-in.png`}>Download task QR</a>
                </div>
              )}
            </section>
          )}

          {/* Controlled Rejection Panel */}
          <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
            <h2 className="font-title text-title-md text-light-error">{t('sec_reject')}</h2>
            <p className="text-body-sm text-light-on-surface-variant">{t('sec_reject_sub')}</p>
            {rejectError && (
              <p className="text-body-sm text-light-error" role="alert">
                {rejectError}
              </p>
            )}
            {complaint.status === 'REJECTED' && complaint.rejectionReason && (
              <div className="rounded bg-light-error-container p-3 text-body-sm text-light-on-error-container">
                {t('st_REJECTED')}: {complaint.rejectionReason}
              </div>
            )}
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={t('rejectPlaceholder')}
              className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
            />
            <button
              type="button"
              onClick={handleReject}
              disabled={busy || !canReview || rejectReason.trim().length < 3}
              className="w-full py-2 px-4 rounded border border-light-error text-light-error font-label text-label-md hover:bg-light-error-container/30 disabled:opacity-50"
            >
              {isRejecting ? 'Rejecting…' : t('btn_reject')}
            </button>
          </div>
        </section>
      </div>
    </StaffSidebarShell>
  );
};
