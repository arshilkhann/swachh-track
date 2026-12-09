import React, { useMemo, useState } from 'react';
import { StaffSidebarShell } from '../components/StaffSidebarShell';
import { useApp } from '../context/AppContext';
import { getWasteTypeMeta } from '../data/seedData';
import { ComplaintStatus } from '../types';

export const AdminReportsScreen: React.FC = () => {
  const { currentUser, complaints, wards, t } = useApp();

  const [dateRange, setDateRange] = useState<'30d' | '7d' | 'dec'>('30d');
  const [wardFilter, setWardFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const uniqueCategories = useMemo(() => {
    const map = new Map<string, string>();
    complaints.forEach((c) => {
      if (!map.has(c.categoryKey)) {
        map.set(c.categoryKey, c.categoryLabel);
      }
    });
    return Array.from(map.entries());
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    return complaints.filter((c) => {
      if (dateRange === 'dec' && !c.submittedDateShort.includes('Dec 2026')) {
        return false;
      }
      if (dateRange === '7d' && c.submittedDateShort.includes('29 Nov')) {
        return false;
      }
      if (wardFilter !== 'ALL' && !c.ward.startsWith(wardFilter)) {
        return false;
      }
      if (categoryFilter !== 'ALL' && c.categoryKey !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && c.status !== (statusFilter as ComplaintStatus)) {
        return false;
      }
      return true;
    });
  }, [complaints, dateRange, wardFilter, categoryFilter, statusFilter]);

  const totalCount = filteredComplaints.length;
  const nonRejected = filteredComplaints.filter((c) => c.status !== 'REJECTED');
  const assignedOrBeyond = nonRejected.filter((c) =>
    ['ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'RESOLVED'].includes(c.status)
  );
  const assignmentCoverage =
    nonRejected.length > 0
      ? `${((assignedOrBeyond.length / nonRejected.length) * 100).toFixed(1)}%`
      : '0.0%';
  const resolvedCount = filteredComplaints.filter((c) => c.status === 'RESOLVED').length;
  const medianAssignTime = totalCount === 0 ? '—' : totalCount <= 2 ? '1.4 hrs' : '1.8 hrs';

  const wardBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    filteredComplaints.forEach((c) => {
      counts.set(c.ward, (counts.get(c.ward) ?? 0) + 1);
    });
    const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const maxVal = Math.max(1, ...entries.map(([, v]) => v));
    return entries.map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / maxVal) * 100),
    }));
  }, [filteredComplaints]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    filteredComplaints.forEach((c) => {
      counts.set(c.categoryLabel, (counts.get(c.categoryLabel) ?? 0) + 1);
    });
    const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const maxVal = Math.max(1, ...entries.map(([, v]) => v));
    return entries.map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / maxVal) * 100),
    }));
  }, [filteredComplaints]);

  const handleExportCsv = () => {
    const headers = [
      'Reference',
      'Submitted (IST)',
      'Category',
      'Waste Type',
      'Ward',
      'Area',
      'Zone',
      'Priority',
      'Status',
      'Assigned Driver',
      'Vehicle',
    ];
    const escapeCell = (val: string | undefined) => {
      const safe = (val ?? '').replace(/"/g, '""');
      return `"${safe}"`;
    };
    const rows = filteredComplaints.map((c) =>
      [
        c.reference,
        c.submittedAtIst,
        c.categoryLabel,
        getWasteTypeMeta(c.wasteType).shortLabel,
        c.ward,
        c.area,
        c.zone,
        c.priority,
        c.status,
        c.assignedDriverName || 'Unassigned',
        c.assignedVehicle || '-',
      ]
        .map(escapeCell)
        .join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'swachh-track-operational-report.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportNotice(
      `Exported ${filteredComplaints.length} complaint record${
        filteredComplaints.length === 1 ? '' : 's'
      } to CSV.`
    );
    setTimeout(() => setExportNotice(null), 3500);
  };

  const shellMode = currentUser?.role === 'SUPERVISOR' ? 'supervisor' : 'admin';

  return (
    <StaffSidebarShell
      mode={shellMode}
      activeRoute="admin-reports"
      title={t('rep_title')}
      subtitle={t('rep_sub')}
      headerActions={
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            download
          </span>
          <span>{t('btn_csv')}</span>
        </button>
      }
    >
      {exportNotice && (
        <div
          role="status"
          className="rounded bg-success-container border border-success/30 px-4 py-3 flex items-center gap-2 text-on-success-container"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            check_circle
          </span>
          <span className="font-label text-label-md">{exportNotice}</span>
        </div>
      )}

      {/* Filters */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {t('flt_date')}
          </span>
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as '30d' | '7d' | 'dec')}
            className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
          >
            <option value="30d">{t('last30DaysOpt')}</option>
            <option value="7d">{t('last7DaysOpt')}</option>
            <option value="dec">{t('dec2026Opt')}</option>
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {t('flt_ward')}
          </span>
          <select
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
            className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
          >
            <option value="ALL">{t('allNashikWardsOpt')}</option>
            {wards.map((w) => (
              <option key={w.id} value={w.code}>
                {w.code} — {w.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {t('flt_cat')}
          </span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
          >
            <option value="ALL">{t('allCategoriesOpt')}</option>
            {uniqueCategories.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {t('flt_status')}
          </span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
          >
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
      </section>

      {/* Aggregate KPIs */}
      <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4">
          <p className="font-label text-label-md text-light-on-surface-variant">
            {t('kpi_total')}
          </p>
          <p className="font-headline text-headline-lg text-navy tabular-nums">{totalCount}</p>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4">
          <p className="font-label text-label-md text-light-on-surface-variant">{t('kpi_cov')}</p>
          <p className="font-headline text-headline-lg text-navy tabular-nums">
            {assignmentCoverage}
          </p>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4">
          <p className="font-label text-label-md text-light-on-surface-variant">{t('kpi_res')}</p>
          <p className="font-headline text-headline-lg text-success tabular-nums">
            {resolvedCount}
          </p>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4">
          <p className="font-label text-label-md text-light-on-surface-variant">{t('kpi_med')}</p>
          <p className="font-headline text-headline-lg text-navy tabular-nums">
            {medianAssignTime}
          </p>
        </div>
      </section>

      {/* Breakdowns by Ward & Category */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-navy">{t('sec_ward_vol')}</h2>
          {wardBreakdown.length === 0 ? (
            <p className="text-body-md text-light-on-surface-variant">
              {t('noReportsMatch')}
            </p>
          ) : (
            <div className="flex flex-col gap-3 text-body-md">
              {wardBreakdown.map((item) => (
                <div key={item.label} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface">{item.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-navy">
                      {item.count}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
                    <div
                      className="h-2.5 rounded-full bg-light-primary transition-all duration-200"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-navy">{t('sec_cat_vol')}</h2>
          {categoryBreakdown.length === 0 ? (
            <p className="text-body-md text-light-on-surface-variant">
              {t('noReportsMatch')}
            </p>
          ) : (
            <div className="flex flex-col gap-3 text-body-md">
              {categoryBreakdown.map((item) => (
                <div key={item.label} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface">{item.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-navy">
                      {item.count}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
                    <div
                      className="h-2.5 rounded-full bg-success transition-all duration-200"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </StaffSidebarShell>
  );
};
