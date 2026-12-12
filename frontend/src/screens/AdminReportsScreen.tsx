import React, { useEffect, useMemo, useState } from 'react';
import { StaffSidebarShell } from '../components/StaffSidebarShell';
import { useApp } from '../context/AppContext';
import { exportReportCsvApi, fetchReportSummaryApi, type ReportSummary } from '../api/reports';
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

  const filters = useMemo(() => ({
    fromDate: dateRange === 'dec' ? '2026-12-01T00:00:00+05:30'
      : new Date(Date.now() - (dateRange === '7d' ? 7 : 30) * 86400000).toISOString(),
    toDate: dateRange === 'dec' ? '2026-12-31T23:59:59.999+05:30' : undefined,
    ward: wardFilter === 'ALL' ? undefined : wardFilter,
    categoryKey: categoryFilter === 'ALL' ? undefined : categoryFilter,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
  }), [dateRange, wardFilter, categoryFilter, statusFilter]);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [reportError, setReportError] = useState('');

  useEffect(() => {
    let current = true;
    setSummary(null);
    setReportError('');
    fetchReportSummaryApi(filters).then(result => {
      if (current) setSummary(result);
    }).catch(() => {
      if (current) setReportError('The report could not be loaded.');
    });
    return () => { current = false; };
  }, [filters]);

  const totalCount = summary?.totalCount ?? 0;
  const resolvedCount = summary?.resolvedCount ?? 0;
  const assignmentCoverage = summary ? `${summary.assignmentCoveragePct}%` : '—';
  const medianMinutes = summary?.medianTimeToAssignMinutes;
  const medianAssignTime = medianMinutes == null ? '—' : `${medianMinutes} min`;
  const wardBreakdown = (summary?.byWard ?? []).map(({ ward, count }, _, rows) => ({
    label: ward, count, pct: Math.round(100 * count / Math.max(1, rows[0].count)),
  }));
  const categoryBreakdown = (summary?.byCategory ?? []).map(({ category, count }, _, rows) => ({
    label: category, count, pct: Math.round(100 * count / Math.max(1, rows[0].count)),
  }));

  const handleExportCsv = async () => {
    try {
      const url = URL.createObjectURL(await exportReportCsvApi(filters));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'swachh-track-operational-report.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportNotice('Report exported.');
    } catch {
      setExportNotice('The report could not be exported.');
    }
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

      {reportError && <p role="alert">{reportError}</p>}
      {!summary && !reportError && <p role="status">Loading report…</p>}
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
