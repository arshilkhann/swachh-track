import { TaskQrCheckIn } from '../components/TaskQrCheckIn';
import React, { useEffect, useRef, useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { NashikMap } from '../components/NashikMap';
import { ResilientImage } from '../components/ResilientImage';
import { StatusBadge, WasteTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { verifyPhotoExifGps } from '../utils/exifGps';
import { getComplaintCoords } from '../utils/geo';
import { prepareEvidencePhoto } from '../utils/evidencePhoto';

export const DriverTaskDetailScreen: React.FC = () => {
  const {
    complaints,
    selectedComplaintId,
    startDriverTask,
    submitDriverEvidence,
    reportDriverBlocker,
    t,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const task =
    complaints.find((c) => c.id === selectedComplaintId) ||
    complaints.find((c) => c.status === 'IN_PROGRESS') ||
    complaints[0];

  const [photoUrl, setPhotoUrl] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [photoMeta, setPhotoMeta] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPreparingPhoto, setIsPreparingPhoto] = useState(false);
  const [evidenceError, setEvidenceError] = useState('');
  const [showMapPin, setShowMapPin] = useState(false);
  const [showBlockerBox, setShowBlockerBox] = useState(false);
  const [blockerText, setBlockerText] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  if (!task) return <p role="status">Task unavailable</p>;

  const taskCoords = getComplaintCoords(task);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.currentTarget.value = '';
    setEvidenceError('');
    setToastMessage(null);
    setPhotoFile(null);
    setPhotoUrl('');
    setPhotoName('');
    setPhotoMeta('');
    setIsPreparingPhoto(true);
    try {
      const photo = await prepareEvidencePhoto(file);
      const gps = await verifyPhotoExifGps(file);
      const sizeMb = (photo.size / (1024 * 1024)).toFixed(1);
      setPhotoUrl(URL.createObjectURL(photo));
      setPhotoName(photo.name);
      setPhotoFile(photo);
      setPhotoMeta(gps.hasGps ? `EXIF GPS (${gps.latitude}, ${gps.longitude}) · ${sizeMb} MB` : `GPS metadata unavailable · ${sizeMb} MB`);
    } catch (error) {
      setEvidenceError(error instanceof Error ? error.message : 'Could not prepare the photo.');
    } finally {
      setIsPreparingPhoto(false);
    }
  };

  const handleSubmitEvidence = async () => {
    if (!photoFile || note.trim().length < 3 || isSubmitting) return;
    setIsSubmitting(true);
    setEvidenceError('');
    setToastMessage(null);
    try {
      await submitDriverEvidence(task.id, {
        photoFile,
        photoUrl,
        photoName,
        photoMeta,
        note: note.trim(),
      });
      setToastMessage('Submitted for supervisor verification (PENDING_VERIFICATION).');
    } catch (error: unknown) {
      const failure = error as { code?: string; response?: { data?: { message?: string } } };
      setEvidenceError(failure.response?.data?.message
        ?? (failure.code === 'ECONNABORTED' ? 'Evidence submission timed out. Check your connection and try again.'
          : 'Could not submit evidence. Check your connection and try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendBlocker = async () => {
    if (!blockerText.trim()) return;
    try {
      await reportDriverBlocker(task.id, blockerText);
      setBlockerText('');
      setShowBlockerBox(false);
      setToastMessage('Field blocker logged and sent to Ward Supervisor.');
    } catch {
      setToastMessage('Failed to report blocker. Please try again.');
    }
  };

  return (
    <MobilePortalShell
      portal="driver"
      title={t('taskExecTitle')}
      subtitle={task.reference}
      backRoute="driver-tasks"
      backLabel={t('backToMyTasks')}
      activeTab="tasks"
      showBottomNav={false}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Task Info & Location */}
      <section className="lg:col-span-6 rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="font-label text-label-sm text-light-primary">
              {task.ward.split(' — ')[0]} · {task.area}
            </span>
            <h2 className="font-title text-title-lg text-navy">{task.title}</h2>
            <div className="mt-1.5">
              <WasteTypeBadge wasteType={task.wasteType} />
            </div>
          </div>
          <StatusBadge status={task.status} />
        </div>
        <p className="text-body-md text-light-on-surface-variant">{task.description}</p>
        <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-3 flex items-center justify-between gap-3">
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant">{t('coordinatesLabel')}</p>
            <p className="font-mono text-mono-sm text-navy tabular-nums">
              {task.latitude || '19.9975'}° N, {task.longitude || '73.7898'}° E
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMapPin((prev) => !prev)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-navy font-label text-label-sm hover:bg-light-surface-container"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              location_on
            </span>
            <span>{t('mapPinBtn')}</span>
          </button>
        </div>

        {showMapPin && (
          <div className="flex flex-col gap-2">
            <NashikMap
              center={[taskCoords.lat, taskCoords.lng]}
              zoom={15}
              heightClass="h-56"
              complaints={[task]}
            />
            <p className="font-mono text-[11px] text-light-on-surface-variant">
              {task.ward} ({taskCoords.lat.toFixed(4)}° N, {taskCoords.lng.toFixed(4)}° E) ·{' '}
              {task.latitude && task.longitude ? 'Reported complaint coordinates' : 'Approximate ward location'}
            </p>
          </div>
        )}

        {task.returnReason && task.status === 'IN_PROGRESS' && (
          <div className="rounded bg-warning-container border border-warning/30 p-3 text-body-sm text-on-warning-container">
            <strong className="font-label">{t('supReturnNote')} </strong>
            {task.returnReason}
          </div>
        )}

        {task.status === 'ASSIGNED' && (
          <TaskQrCheckIn onCheckIn={async checkIn => {
            await startDriverTask(task.id, checkIn);
            setToastMessage('Task QR and location verified. Cleanup is now in progress.');
          }} />
        )}
      </section>

      {/* Completion Evidence Upload */}
      <section className="lg:col-span-6 rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 shadow-sm">
        <div>
          <h2 className="font-title text-title-md text-navy">Completion evidence</h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Upload a photo showing the completed cleanup and add a short note.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />


        <div className="rounded border border-success/40 bg-light-surface-container-low p-3 flex items-center gap-3">
          <ResilientImage
            src={photoUrl || task.afterPhotoUrl || ''}
            alt="Geotagged cleared waste bin site photo"
            className="w-20 h-14 object-cover rounded-sm border border-light-outline-variant shrink-0"
          />
          <div className="flex-1 min-w-0">
            <p className="font-label text-label-md text-navy truncate">{photoName || task.afterPhotoName || 'No completion photo selected'}</p>
            <p className="text-body-sm text-light-on-surface-variant tabular-nums">{photoMeta || task.afterPhotoMeta}</p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isPreparingPhoto || isSubmitting}
            className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-navy shrink-0"
          >
            {isPreparingPhoto ? 'Preparing photo…' : photoFile ? t('replaceBtn') : 'Choose photo'}
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">
            {t('fieldNoteLabel')}
          </span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          />
        </label>

        {evidenceError && <p role="alert" className="text-light-error">{evidenceError}</p>}
        {toastMessage && (
          <div className="rounded bg-success-container p-3 text-on-success-container text-body-sm" role="status">
            {toastMessage}
          </div>
        )}

        <button
          type="button"
          onClick={handleSubmitEvidence}
          disabled={task.status !== 'IN_PROGRESS' || !photoFile || note.trim().length < 3 || isSubmitting}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            upload_file
          </span>
          <span>{isSubmitting ? 'Submitting evidence…' : t('submitForVerifyBtn')}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowBlockerBox((prev) => !prev)}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] rounded bg-light-surface-container-lowest border border-light-error text-light-error font-label text-label-md hover:bg-light-error-container/30"
        >
          <span>{t('reportBlockerBtn')}</span>
        </button>

        {showBlockerBox && (
          <div className="rounded bg-light-error-container/40 border border-light-error/30 p-3 flex flex-col gap-2">
            <span className="font-label text-label-md text-light-on-error-container">
              {t('blockerReasonLabel')}
            </span>
            <input
              type="text"
              value={blockerText}
              onChange={(e) => setBlockerText(e.target.value)}
              placeholder={t('blockerPlaceholder')}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md"
            />
            <button
              type="button"
              onClick={handleSendBlocker}
              className="self-end px-3 py-1.5 rounded bg-light-error text-light-on-error font-label text-label-sm"
            >
              {t('sendBlockerBtn')}
            </button>
          </div>
        )}
      </section>
      </div>
    </MobilePortalShell>
  );
};
