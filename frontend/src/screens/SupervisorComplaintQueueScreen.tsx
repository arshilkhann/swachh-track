import React, { useMemo, useState } from 'react';
import { StaffSidebarShell } from '../components/StaffSidebarShell';
import { PriorityBadge, StatusBadge, WasteTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';

export const SupervisorComplaintQueueScreen: React.FC = () => {
  const { complaints, wards, navigate, t } = useApp();

  const [refQuery, setRefQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL_ACTIVE');
  const [wardFilter, setWardFilter] = useState('ALL');
  const [prioFilter, setPrioFilter] = useState('ALL');

  const activeTotal = complaints.filter(
    (c) => c.status !== 'RESOLVED' && c.status !== 'REJECTED'
  ).length;

  const filtered = useMemo(() => {
    const q = refQuery.trim().toLowerCase();
    return complaints.filter((c) => {
      const matchesRef =
        !q ||
        c.reference.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.area.toLowerCase().includes(q) ||
        c.categoryLabel.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'ALL_ACTIVE'
          ? c.status !== 'RESOLVED' && c.status !== 'REJECTED'
          : statusFilter === 'ALL'
            ? true
            : c.status === statusFilter;
      const matchesWard = wardFilter === 'ALL' || c.ward.startsWith(wardFilter);
      const matchesPrio = prioFilter === 'ALL' || c.priority === prioFilter;
      return matchesRef && matchesStatus && matchesWard && matchesPrio;
    });
  }, [complaints, refQuery, statusFilter, wardFilter, prioFilter]);

  return (
    <StaffSidebarShell
      mode="supervisor"
      activeRoute="supervisor-queue"
      title={t('q_title')}
      subtitle={t('q_sub')}
      headerActions={
        <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
          {filtered.length} shown · {activeTotal} {t('activeComplaintsLabel')}
        </span>
      }
    >
      {/* Filter Bar */}
      <section
        aria-label="Queue filters"
        className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
      >
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {t('flt_ref')}
          </span>
          <input
            type="search"
            value={refQuery}
            onChange={(e) => setRefQuery(e.target.value)}
            placeholder="NMC-2026-..."
            className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {t('flt_status')}
          </span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
          >
            <option value="ALL_ACTIVE">{t('allActiveOpt')}</option>
            <option value="ALL">{t('allStatusesOpt')}</option>
            <option value="SUBMITTED">{t('st_SUBMITTED')}</option>
            <option value="UNDER_REVIEW">{t('st_UNDER_REVIEW')}</option>
            <option value="ASSIGNED">{t('st_ASSIGNED')}</option>
            <option value="IN_PROGRESS">{t('st_IN_PROGRESS')}</option>
            <option value="PENDING_VERIFICATION">{t('st_PENDING_VERIFICATION')}</option>
            <option value="RESOLVED">{t('st_RESOLVED')}</option>
            <option value="REJECTED">{t('st_REJECTED')}</option>
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {t('flt_ward')}
          </span>
          <select
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
            className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
          >
            <option value="ALL">{t('allZoneAWardsOpt')}</option>
            {wards.map((w) => (
              <option key={w.id} value={w.code}>
                {w.code} — {w.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {t('flt_prio')}
          </span>
          <select
            value={prioFilter}
            onChange={(e) => setPrioFilter(e.target.value)}
            className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
          >
            <option value="ALL">{t('allPrioritiesOpt')}</option>
            <option value="High">{t('prio_High')}</option>
            <option value="Medium">{t('prio_Medium')}</option>
            <option value="Low">{t('prio_Low')}</option>
          </select>
        </label>

        <button
          type="button"
          onClick={() => {
            setRefQuery('');
            setStatusFilter('ALL_ACTIVE');
            setWardFilter('ALL');
            setPrioFilter('ALL');
          }}
          className="px-4 py-2 min-h-[40px] rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
        >
          {t('resetFilters')}
        </button>
      </section>

      {/* Queue Data Table */}
      <div className="w-full overflow-x-auto rounded border border-light-outline-variant bg-light-surface-container-lowest">
        <table className="w-full text-left border-collapse">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_ref')}
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_cat')}
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_ward')}
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_prio')}
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_status')}
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_sub')}
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant text-right"
              >
                {t('th_action')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {filtered.map((c) => {
              const isVerify = c.status === 'PENDING_VERIFICATION';
              const isInProg = c.status === 'IN_PROGRESS' || c.status === 'ASSIGNED';
              return (
                <tr key={c.id} className="hover:bg-light-surface-container-low/60">
                  <td className="px-4 py-3.5 font-mono text-mono-sm text-navy tabular-nums whitespace-nowrap">
                    {c.reference}
                  </td>
                  <td className="px-4 py-3.5 text-body-md text-light-on-surface">
                    <p>{c.categoryLabel}</p>
                    <div className="mt-1">
                      <WasteTypeBadge wasteType={c.wasteType} />
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-body-md text-light-on-surface-variant">
                    {c.ward.split(' — ')[0]} · {c.area}
                  </td>
                  <td className="px-4 py-3.5">
                    <PriorityBadge priority={c.priority} />
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={c.status} showIcon={false} />
                  </td>
                  <td className="px-4 py-3.5 text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                    {c.submittedAtIst.replace(' IST', '')}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    {isVerify ? (
                      <button
                        type="button"
                        onClick={() => navigate('supervisor-verify', { complaintId: c.id })}
                        className="px-3 py-1.5 rounded bg-warning text-on-warning font-label text-label-sm"
                      >
                        {t('act_ver')}
                      </button>
                    ) : isInProg ? (
                      <button
                        type="button"
                        onClick={() => navigate('supervisor-review', { complaintId: c.id })}
                        className="text-label-md text-light-primary hover:underline font-label"
                      >
                        {t('act_insp')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate('supervisor-review', { complaintId: c.id })}
                        className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                      >
                        {c.status === 'SUBMITTED' ? t('act_rev') : t('act_asn')}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-body-md text-light-on-surface-variant"
                >
                  {t('noQueueMatch')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </StaffSidebarShell>
  );
};
