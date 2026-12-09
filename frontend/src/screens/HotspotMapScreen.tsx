import React, { useMemo, useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { NashikMap } from '../components/NashikMap';
import { StaffSidebarShell } from '../components/StaffSidebarShell';
import { WasteTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { WASTE_TYPE_OPTIONS } from '../data/seedData';
import { HotspotSeverity, WasteType } from '../types';
import { detectGarbageHotspots } from '../utils/geo';

interface HotspotMapScreenProps {
  portalMode: 'citizen' | 'supervisor' | 'admin';
}

export const HotspotMapScreen: React.FC<HotspotMapScreenProps> = ({ portalMode }) => {
  const { complaints, navigate, t } = useApp();
  const [severityFilter, setSeverityFilter] = useState<'ALL' | HotspotSeverity>('ALL');
  const [wasteFilter, setWasteFilter] = useState<'ALL' | WasteType>('ALL');
  const [selectedHotspotId, setSelectedHotspotId] = useState<string>('');

  const filteredComplaints = useMemo(() => {
    if (wasteFilter === 'ALL') return complaints;
    return complaints.filter((c) => c.wasteType === wasteFilter);
  }, [complaints, wasteFilter]);

  const hotspots = useMemo(() => {
    const detected = detectGarbageHotspots(filteredComplaints);
    if (severityFilter === 'ALL') return detected;
    return detected.filter((h) => h.severity === severityFilter);
  }, [filteredComplaints, severityFilter]);

  const criticalCount = hotspots.filter((h) => h.severity === 'Critical').length;
  const totalHotspotReports = hotspots.reduce((sum, h) => sum + h.activeCount, 0);

  const selectedHotspot =
    hotspots.find((h) => h.id === selectedHotspotId) || hotspots[0] || null;

  const content = (
    <div className="flex flex-col gap-6">
      {/* KPI Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Hotspot detection summary">
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center justify-between gap-3">
          <div>
            <p className="font-label text-label-sm text-light-outline uppercase tracking-wider">
              {t('hsTotalZones')}
            </p>
            <p className="font-headline text-headline-lg text-navy tabular-nums mt-1">
              {hotspots.length}
            </p>
          </div>
          <span className="material-symbols-outlined text-headline-md text-light-primary" aria-hidden="true">
            share_location
          </span>
        </div>

        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center justify-between gap-3">
          <div>
            <p className="font-label text-label-sm text-light-outline uppercase tracking-wider">
              {t('hsCriticalZones')}
            </p>
            <p className="font-headline text-headline-lg text-light-error tabular-nums mt-1">
              {criticalCount}
            </p>
          </div>
          <span className="material-symbols-outlined text-headline-md text-light-error" aria-hidden="true">
            warning
          </span>
        </div>

        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center justify-between gap-3">
          <div>
            <p className="font-label text-label-sm text-light-outline uppercase tracking-wider">
              {t('hsActiveReports')}
            </p>
            <p className="font-headline text-headline-lg text-navy tabular-nums mt-1">
              {totalHotspotReports}
            </p>
          </div>
          <span className="material-symbols-outlined text-headline-md text-warning" aria-hidden="true">
            pin_drop
          </span>
        </div>
      </section>

      {/* Filters */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-label text-label-sm text-navy mr-1">{t('hsSeverityFilter')}:</span>
          {(['ALL', 'Critical', 'High', 'Moderate'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => {
                setSeverityFilter(sev);
                setSelectedHotspotId('');
              }}
              className={`px-3 py-1.5 rounded font-label text-label-sm transition-colors whitespace-nowrap ${
                severityFilter === sev
                  ? 'bg-navy text-on-navy'
                  : 'bg-light-surface-container-low text-navy hover:bg-light-surface-container'
              }`}
            >
              {sev === 'ALL' ? t('allLabel') : sev}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="hotspot-waste-filter" className="font-label text-label-sm text-navy whitespace-nowrap">
            {t('wasteTypeLabel')}:
          </label>
          <select
            id="hotspot-waste-filter"
            value={wasteFilter}
            onChange={(e) => {
              setWasteFilter(e.target.value as 'ALL' | WasteType);
              setSelectedHotspotId('');
            }}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-body-sm text-navy focus:outline-none focus:border-light-primary"
          >
            <option value="ALL">{t('allWasteStreams')}</option>
            {WASTE_TYPE_OPTIONS.map((wt) => (
              <option key={wt.value} value={wt.value}>
                {t(`wt_${wt.value}`)}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Interactive Map + Ranked Hotspot List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-navy">{t('hsMapHeading')}</h2>
              <p className="text-body-sm text-light-on-surface-variant">{t('hsMapSub')}</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-label text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> Critical
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" /> High
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" /> Moderate
              </span>
            </div>
          </div>

          <NashikMap
            heightClass="h-[360px] sm:h-[440px]"
            hotspots={hotspots}
            complaints={filteredComplaints}
            selectedHotspotId={selectedHotspot?.id}
            onSelectHotspot={(id) => setSelectedHotspotId(id)}
          />
        </div>

        <div className="xl:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-navy">{t('hsDetectedList')}</h2>
            <span className="font-mono text-mono-sm text-light-outline tabular-nums">
              {hotspots.length} {t('hsClusterLabel')}
            </span>
          </div>

          {hotspots.length === 0 ? (
            <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-6 text-center text-body-md text-light-on-surface-variant">
              {t('hsNoMatch')}
            </div>
          ) : (
            <div className="flex flex-col gap-3 max-h-[480px] overflow-y-auto pr-1">
              {hotspots.map((hs, idx) => {
                const isSelected = selectedHotspot?.id === hs.id;
                const sevClass =
                  hs.severity === 'Critical'
                    ? 'bg-light-error-container text-light-on-error-container'
                    : hs.severity === 'High'
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-light-secondary-container text-light-on-secondary-container';

                return (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => setSelectedHotspotId(hs.id)}
                    className={`w-full text-left rounded border p-4 transition-colors flex flex-col gap-2 ${
                      isSelected
                        ? 'bg-light-surface-container-lowest border-light-primary ring-1 ring-light-primary/30'
                        : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-outline'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[11px] text-light-outline">
                          #{idx + 1} · {hs.ward}
                        </p>
                        <h3 className="font-title text-title-md text-navy">{hs.area}</h3>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${sevClass}`}>
                        {hs.severity}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-body-sm text-light-on-surface-variant">
                      <WasteTypeBadge wasteType={hs.dominantWasteType} />
                      <span className="font-mono text-[11px] tabular-nums">
                        {hs.complaintCount} {t('hsReportsLabel')} ({hs.activeCount} {t('hsOpenLabel')})
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-light-outline-variant/60 text-[11px] font-mono text-light-outline">
                      <span>
                        {hs.latitude.toFixed(4)}° N, {hs.longitude.toFixed(4)}° E
                      </span>
                      <span>{hs.complaintRefs.slice(0, 3).join(', ')}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {selectedHotspot && (
            <div className="rounded bg-navy text-on-navy p-4 flex flex-col gap-2">
              <p className="font-label text-label-sm text-on-navy-container uppercase tracking-wider">
                {t('hsActionHeading')}
              </p>
              <p className="text-body-sm text-on-navy">
                <strong>{selectedHotspot.area}</strong> ({selectedHotspot.ward}) —{' '}
                {selectedHotspot.complaintCount} {t('hsReportsLabel')} clustered within{' '}
                {selectedHotspot.radiusMeters} m.
              </p>
              <div className="pt-1">
                {portalMode === 'citizen' ? (
                  <button
                    type="button"
                    onClick={() => navigate('citizen-submit')}
                    className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                  >
                    {t('reportGarbage')}
                  </button>
                ) : portalMode === 'supervisor' ? (
                  <button
                    type="button"
                    onClick={() => navigate('supervisor-queue')}
                    className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                  >
                    {t('nav_queue')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('admin-reports')}
                    className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                  >
                    {t('nav_rep')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (portalMode === 'citizen') {
    return (
      <MobilePortalShell
        portal="citizen"
        title={t('hsTitle')}
        subtitle={t('hsSubtitle')}
        backRoute="citizen-dashboard"
        backLabel={t('navHome')}
        activeTab="hotspots"
      >
        {content}
      </MobilePortalShell>
    );
  }

  return (
    <StaffSidebarShell
      mode={portalMode}
      activeRoute={portalMode === 'admin' ? 'admin-hotspots' : 'supervisor-hotspots'}
      title={t('hsTitle')}
      subtitle={t('hsSubtitle')}
    >
      {content}
    </StaffSidebarShell>
  );
};
