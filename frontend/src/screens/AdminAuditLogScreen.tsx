import React, { useState } from 'react';
import { StaffSidebarShell } from '../components/StaffSidebarShell';
import { useApp } from '../context/AppContext';

export const AdminAuditLogScreen: React.FC = () => {
  const { auditLogs, t } = useApp();
  const [show403Preview, setShow403Preview] = useState(false);

  const badgeToneClass = (tone?: 'default' | 'error' | 'success' | 'warning') => {
    switch (tone) {
      case 'error':
        return 'bg-light-error-container text-light-on-error-container';
      case 'success':
        return 'bg-success-container text-on-success-container';
      case 'warning':
        return 'bg-warning-container text-on-warning-container';
      default:
        return 'bg-light-secondary-container text-light-on-secondary-container';
    }
  };

  return (
    <StaffSidebarShell
      mode="admin"
      activeRoute="admin-audit"
      title={t('aud_title')}
      subtitle={t('aud_sub')}
      headerActions={
        <button
          type="button"
          onClick={() => setShow403Preview((prev) => !prev)}
          className="px-3.5 py-2 rounded border border-light-outline-variant text-navy font-label text-label-md hover:bg-light-surface-container-low"
        >
          {t('btn_403')}
        </button>
      }
    >
      {/* Permission Denied State Demo */}
      {show403Preview && (
        <div
          className="rounded bg-light-error-container border border-light-error/30 p-4 flex items-start gap-3"
          role="alert"
        >
          <span
            className="material-symbols-outlined text-light-on-error-container text-title-lg shrink-0"
            aria-hidden="true"
          >
            lock
          </span>
          <div className="flex-1">
            <p className="font-label text-label-lg text-light-on-error-container">
              {t('err_403_title')}
            </p>
            <p className="text-body-sm text-light-on-error-container">{t('err_403_sub')}</p>
          </div>
          <button
            type="button"
            onClick={() => setShow403Preview(false)}
            className="text-label-sm text-light-on-error-container underline shrink-0"
          >
            {t('dismiss')}
          </button>
        </div>
      )}

      {/* Audit Table */}
      <div className="rounded border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_ts')}
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_actor')}
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_act')}
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_target')}
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
              >
                {t('th_sum')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {auditLogs.map((entry) => (
              <tr key={entry.id} className="hover:bg-light-surface-container-low/50">
                <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                  {entry.timestampIst}
                </td>
                <td className="px-4 py-3 text-body-md font-semibold text-navy whitespace-nowrap">
                  {entry.actor}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-mono-sm ${badgeToneClass(
                      entry.tone
                    )}`}
                  >
                    {entry.action}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-mono-sm text-navy whitespace-nowrap">
                  {entry.targetEntity}
                </td>
                <td className="px-4 py-3 text-body-md text-light-on-surface-variant">
                  {entry.summary}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </StaffSidebarShell>
  );
};
