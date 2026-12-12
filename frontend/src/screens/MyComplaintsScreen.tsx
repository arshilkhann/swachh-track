import React, { useMemo, useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { StatusBadge, WasteTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';

type StatusFilter = 'ALL' | 'OPEN' | 'RESOLVED' | 'REJECTED';

export const MyComplaintsScreen: React.FC = () => {
  const { currentUser, complaints, deleteCitizenComplaint, navigate, t } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [showNetworkBanner, setShowNetworkBanner] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletedBanner, setDeletedBanner] = useState<string | null>(null);

  const citizenComplaints = useMemo(() => {
    return complaints.filter((c) =>
      currentUser?.role === 'CITIZEN'
        ? c.citizenId === currentUser.id || c.citizenId === 'usr-citizen-1'
        : true
    );
  }, [complaints, currentUser]);

  const counts = useMemo(() => {
    const open = citizenComplaints.filter(
      (c) => c.status !== 'RESOLVED' && c.status !== 'REJECTED'
    ).length;
    const resolved = citizenComplaints.filter((c) => c.status === 'RESOLVED').length;
    const rejected = citizenComplaints.filter((c) => c.status === 'REJECTED').length;
    return { all: citizenComplaints.length, open, resolved, rejected };
  }, [citizenComplaints]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return citizenComplaints.filter((c) => {
      const statusBucket =
        c.status === 'RESOLVED' ? 'RESOLVED' : c.status === 'REJECTED' ? 'REJECTED' : 'OPEN';
      const matchesStatus = statusFilter === 'ALL' || statusBucket === statusFilter;
      const matchesQuery =
        !q ||
        c.reference.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.ward.toLowerCase().includes(q) ||
        c.area.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [citizenComplaints, search, statusFilter]);

  const filterChips: { key: StatusFilter; label: string }[] = [
    { key: 'ALL', label: `${t('filterAll')} (${counts.all})` },
    { key: 'OPEN', label: `${t('filterOpen')} (${counts.open})` },
    { key: 'RESOLVED', label: `${t('filterResolved')} (${counts.resolved})` },
    { key: 'REJECTED', label: `${t('filterRejected')} (${counts.rejected})` },
  ];

  return (
    <MobilePortalShell
      portal="citizen"
      title={t('appBrand')}
      subtitle={t('portalSub')}
      activeTab="complaints"
    >
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg-mobile text-navy">
          {t('myComplaintsHeading')}
        </h1>
        <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
          {citizenComplaints.length} {t('recordsLabel')}
        </span>
      </div>

      {/* Search & Filter Bar */}
      <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="relative flex items-center flex-1 max-w-md">
          <span
            className="material-symbols-outlined absolute left-3 text-light-outline text-title-md pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchRefPlaceholder')}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-3 py-2.5 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          {filterChips.map((chip) => {
            const active = statusFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setStatusFilter(chip.key)}
                className={
                  active
                    ? 'px-3.5 py-2 rounded-full bg-navy text-on-navy font-label text-label-sm shrink-0 whitespace-nowrap'
                    : 'px-3.5 py-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-sm shrink-0 whitespace-nowrap hover:bg-light-surface-container-low'
                }
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Poor Network Retry Banner (optional state demo) */}
      {showNetworkBanner && (
        <div
          className="rounded bg-warning-container border border-warning/30 p-3 flex items-center justify-between gap-3"
          role="status"
        >
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined text-on-warning-container text-title-md"
              aria-hidden="true"
            >
              wifi_off
            </span>
            <p className="text-body-sm text-on-warning-container">
              Connection unstable. Showing last synced records.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNetworkBanner(false)}
            className="px-2.5 py-1 rounded bg-light-surface-container-lowest text-navy font-label text-label-sm"
          >
            Retry
          </button>
        </div>
      )}

      {deletedBanner && (
        <div
          role="status"
          className="rounded bg-success-container border border-success/30 px-4 py-3 flex items-center justify-between gap-2 text-body-sm text-on-success-container"
        >
          <span>{deletedBanner}</span>
          <button
            type="button"
            onClick={() => setDeletedBanner(null)}
            className="font-label text-label-sm underline"
          >
            {t('dismiss')}
          </button>
        </div>
      )}

      {/* Complaint List */}
      {filtered.length > 0 ? (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((c) => {
            const isConfirming = confirmDeleteId === c.id;
            const canDelete = c.status === 'SUBMITTED';
            return (
              <article
                key={c.id}
                className="w-full rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col justify-between gap-3 hover:border-light-primary transition-colors shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => navigate('citizen-detail', { complaintId: c.id })}
                  className="w-full text-left flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                      {c.reference}
                    </span>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="flex items-start justify-between gap-2 w-full">
                    <h2 className="font-title text-title-md text-light-on-surface">{c.title}</h2>
                    <WasteTypeBadge wasteType={c.wasteType} />
                  </div>
                  <p className="text-body-sm text-light-on-surface-variant">
                    {c.ward.split(' — ')[0]} · {c.area} ·{' '}
                    {c.status === 'REJECTED' ? t('reasonRecorded') : c.submittedDateShort}
                  </p>
                </button>

                <div className="pt-2.5 border-t border-light-outline-variant/60 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('citizen-detail', { complaintId: c.id })}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    {t('viewDetails')}
                  </button>

                  {canDelete &&
                    (isConfirming ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded border border-light-outline-variant font-label text-[11px] text-navy"
                        >
                          {t('cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (await deleteCitizenComplaint(c.id)) {
                              setDeletedBanner(`${t('complaintDeletedMsg')} (${c.reference})`);
                            }
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 rounded bg-light-error text-light-on-error font-label text-[11px]"
                        >
                          {t('confirmDeleteBtn')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-error/40 text-light-error hover:bg-light-error-container/40 font-label text-[11px]"
                      >
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          delete
                        </span>
                        <span>{t('deleteComplaintBtn')}</span>
                      </button>
                    ))}
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-6 text-center flex flex-col items-center gap-3">
          <span
            className="material-symbols-outlined text-display-lg-mobile text-light-outline"
            aria-hidden="true"
          >
            search_off
          </span>
          <div>
            <h2 className="font-title text-title-md text-navy">{t('noMatchingComplaints')}</h2>
            <p className="text-body-sm text-light-on-surface-variant">
              {t('noMatchingDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('ALL');
            }}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
          >
            {t('resetFilters')}
          </button>
        </section>
      )}
    </MobilePortalShell>
  );
};
