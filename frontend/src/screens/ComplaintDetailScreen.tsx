import React, { useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { ResilientImage } from '../components/ResilientImage';
import { StatusBadge, WasteTypeBadge } from '../components/StatusBadge';
import { STITCH_IMAGES } from '../constants/assets';
import { useApp } from '../context/AppContext';

export const ComplaintDetailScreen: React.FC = () => {
  const {
    complaints,
    selectedComplaintId,
    submitCitizenFeedback,
    deleteCitizenComplaint,
    navigate,
    t,
  } = useApp();

  const complaint =
    complaints.find((c) => c.id === selectedComplaintId) ||
    complaints.find((c) => c.reference === 'NMC-2026-04140') ||
    complaints[0];

  const [rating, setRating] = useState<'satisfied' | 'neutral' | 'unsatisfied'>('satisfied');
  const [comment, setComment] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!complaint) return <p role="status">Complaint unavailable</p>;

  const dotColorMap: Record<string, string> = {
    success: 'bg-success',
    primary: 'bg-light-primary',
    secondary: 'bg-light-secondary',
    outline: 'bg-light-outline',
    warning: 'bg-warning',
    error: 'bg-light-error',
  };

  const titleColorMap: Record<string, string> = {
    success: 'text-success',
    primary: 'text-navy',
    secondary: 'text-navy',
    outline: 'text-light-on-surface-variant',
    warning: 'text-warning',
    error: 'text-light-error',
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await submitCitizenFeedback(complaint.id, { rating, comment });
    } catch {
      // Error handled silently, state updated on success
    }
  };

  return (
    <MobilePortalShell
      portal="citizen"
      title={t('detailTitle')}
      subtitle={complaint.reference}
      backRoute="citizen-complaints"
      backLabel={t('backToMyComplaints')}
      activeTab="complaints"
      showBottomNav={false}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Submitted Summary Card */}
          <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="font-label text-label-sm text-light-primary">
              {complaint.ward.split(' — ')[0]} · {complaint.area}
            </span>
            <h2 className="font-title text-title-lg text-navy">{complaint.title}</h2>
            <div className="mt-1.5">
              <WasteTypeBadge wasteType={complaint.wasteType} />
            </div>
          </div>
          <StatusBadge status={complaint.status} />
        </div>
        <p className="text-body-md text-light-on-surface-variant">{complaint.description}</p>
        {complaint.rejectionReason && (
          <div className="rounded bg-light-error-container border border-light-error/30 p-3 text-body-sm text-light-on-error-container">
            <strong className="font-label">{t('rejectionReasonLabel')} </strong>
            {complaint.rejectionReason}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-light-outline-variant text-body-sm">
          <div>
            <p className="font-label text-label-sm text-light-outline">{t('submittedLabel')}</p>
            <p className="text-body-sm text-light-on-surface tabular-nums">
              {complaint.submittedAtIst}
            </p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-outline">{t('coordinatesLabel')}</p>
            <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
              {complaint.latitude && complaint.longitude
                ? `${complaint.latitude}, ${complaint.longitude}`
                : t('manualWardEntry')}
            </p>
          </div>
        </div>

        {complaint.status === 'SUBMITTED' && (
          <div className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
            <p className="text-body-sm text-light-on-surface-variant">{t('deleteEligibleNote')}</p>
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 rounded border border-light-outline-variant font-label text-label-sm text-navy"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (await deleteCitizenComplaint(complaint.id)) {
                      navigate('citizen-complaints');
                    }
                  }}
                  className="px-3 py-1.5 rounded bg-light-error text-light-on-error font-label text-label-sm"
                >
                  {t('confirmDeleteBtn')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-error text-light-error hover:bg-light-error-container/40 font-label text-label-sm"
              >
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  delete
                </span>
                <span>{t('deleteComplaintBtn')}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Photos: Citizen Report vs Verified Resolution */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3 shadow-sm">
        <h2 className="font-title text-title-md text-navy">{t('evidencePhotosTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <figure className="flex flex-col gap-1.5">
            <ResilientImage
              src={complaint.beforePhotoUrl}
              fallbackSrc={STITCH_IMAGES.complaintOverflowBin.fallback}
              alt="Citizen submitted site photo"
              className="w-full h-40 object-cover rounded-sm border border-light-outline-variant"
            />
            <figcaption className="font-label text-label-sm text-light-on-surface-variant">
              {t('citizenReportCaption')}
            </figcaption>
          </figure>
          <figure className="flex flex-col gap-1.5">
            {complaint.afterPhotoUrl ? (
              <>
                <ResilientImage
                  src={complaint.afterPhotoUrl}
                  fallbackSrc={STITCH_IMAGES.evidenceClearedSite.fallback}
                  alt="Driver completion evidence photo"
                  className="w-full h-40 object-cover rounded-sm border border-success/40"
                />
                <figcaption className="font-label text-label-sm text-success">
                  {t('verifiedCompletionCaption')}
                </figcaption>
              </>
            ) : (
              <>
                <div className="w-full h-40 rounded-sm border border-dashed border-light-outline-variant bg-light-surface-container-low flex flex-col items-center justify-center p-2 text-center">
                  <span
                    className="material-symbols-outlined text-title-lg text-light-outline"
                    aria-hidden="true"
                  >
                    hourglass_empty
                  </span>
                  <span className="text-body-sm text-light-on-surface-variant mt-1">
                    {t('awaitingCompletion')}
                  </span>
                </div>
                <figcaption className="font-label text-label-sm text-light-outline">
                  {t('completionPhotoCaption')}
                </figcaption>
              </>
            )}
          </figure>
        </div>
      </section>

      {/* Citizen Feedback Section (Eligible after RESOLVED) */}
      {complaint.status === 'RESOLVED' && (
        <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3 shadow-sm">
          <h2 className="font-title text-title-md text-navy">{t('submitFeedbackTitle')}</h2>
          <p className="text-body-sm text-light-on-surface-variant">
            {t('submitFeedbackSub')}
          </p>

          {complaint.feedback ? (
            <div
              className="rounded bg-success-container p-3 text-on-success-container text-body-sm flex flex-col gap-1"
              role="status"
            >
              <p className="font-label text-label-md">
                {t('feedbackRecordedMsg')} {complaint.reference}.
              </p>
              <p>
                {t('ratingLabel')} <span className="capitalize font-semibold">{complaint.feedback.rating}</span>
                {complaint.feedback.comment ? ` · "${complaint.feedback.comment}"` : ''}
              </p>
            </div>
          ) : (
            <form onSubmit={handleFeedbackSubmit} className="flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: 'satisfied', label: t('ratingSatisfied') },
                    { value: 'neutral', label: t('ratingNeutral') },
                    { value: 'unsatisfied', label: t('ratingUnsatisfied') },
                  ] as const
                ).map((opt) => (
                  <label key={opt.value} className="cursor-pointer">
                    <input
                      type="radio"
                      name="rating"
                      value={opt.value}
                      checked={rating === opt.value}
                      onChange={() => setRating(opt.value)}
                      className="sr-only peer"
                    />
                    <span className="block text-center py-2 px-2 rounded border border-light-outline-variant peer-checked:border-light-primary peer-checked:bg-light-secondary-container peer-checked:text-navy font-label text-label-md">
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t('feedbackPlaceholder')}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              />
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
              >
                {t('submitFeedbackBtn')}
              </button>
            </form>
          )}
        </section>
      )}
        </div>

      {/* Append-Only Status Timeline */}
      <section className="lg:col-span-5 rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 shadow-sm">
        <h2 className="font-title text-title-md text-navy">{t('statusHistoryTitle')}</h2>
        <ol className="flex flex-col gap-4 border-l-2 border-light-outline-variant pl-4 ml-2">
          {complaint.timeline.map((item) => (
            <li key={item.id} className="relative">
              <span
                className={`absolute -left-[23px] top-1 w-3 h-3 rounded-full ring-4 ring-light-surface-container-lowest ${
                  dotColorMap[item.tone] || 'bg-light-outline'
                }`}
              />
              <p className={`font-label text-label-md ${titleColorMap[item.tone] || 'text-navy'}`}>
                {item.statusLabel}
              </p>
              <p className="text-body-sm text-light-on-surface">{item.description}</p>
              <p className="text-body-sm text-light-outline tabular-nums">{item.timestampIst}</p>
            </li>
          ))}
        </ol>
      </section>
      </div>
    </MobilePortalShell>
  );
};
