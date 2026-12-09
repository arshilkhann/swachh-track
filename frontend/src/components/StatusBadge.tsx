import React from 'react';
import { useApp } from '../context/AppContext';
import { getWasteTypeMeta } from '../data/seedData';
import { ComplaintStatus, PriorityLevel, WasteType } from '../types';

export const StatusBadge: React.FC<{ status: ComplaintStatus; showIcon?: boolean }> = ({
  status,
  showIcon = true,
}) => {
  const { t } = useApp();
  const config: Record<ComplaintStatus, { classes: string; icon: string }> = {
    SUBMITTED: {
      classes: 'bg-light-secondary-container text-light-on-secondary-container',
      icon: 'schedule',
    },
    UNDER_REVIEW: {
      classes: 'bg-light-secondary-container text-light-on-secondary-container',
      icon: 'manage_search',
    },
    ASSIGNED: {
      classes: 'bg-light-secondary-container text-light-on-secondary-container',
      icon: 'assignment_turned_in',
    },
    IN_PROGRESS: {
      classes: 'bg-warning-container text-on-warning-container',
      icon: 'local_shipping',
    },
    PENDING_VERIFICATION: {
      classes: 'bg-warning-container text-on-warning-container',
      icon: 'verified_user',
    },
    RESOLVED: {
      classes: 'bg-success-container text-on-success-container',
      icon: 'check_circle',
    },
    REJECTED: {
      classes: 'bg-light-error-container text-light-on-error-container',
      icon: 'cancel',
    },
  };

  const c = config[status];
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 ${c.classes}`}
    >
      {showIcon && (
        <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
          {c.icon}
        </span>
      )}
      <span>{t(`st_${status}`)}</span>
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: PriorityLevel }> = ({ priority }) => {
  const { t } = useApp();
  const cls =
    priority === 'High'
      ? 'bg-light-error-container text-light-on-error-container'
      : priority === 'Medium'
        ? 'bg-warning-container text-on-warning-container'
        : 'bg-light-surface-container text-light-on-surface-variant';
  return (
    <span className={`inline-block px-2 py-0.5 rounded font-label text-label-sm whitespace-nowrap ${cls}`}>
      {t(`prio_${priority}`)}
    </span>
  );
};

export const WasteTypeBadge: React.FC<{ wasteType?: WasteType }> = ({ wasteType }) => {
  const { t } = useApp();
  const meta = getWasteTypeMeta(wasteType);
  const toneCls =
    meta.badgeTone === 'error'
      ? 'bg-light-error-container text-light-on-error-container'
      : meta.badgeTone === 'success'
        ? 'bg-success-container text-on-success-container'
        : meta.badgeTone === 'warning'
          ? 'bg-warning-container text-on-warning-container'
          : meta.badgeTone === 'primary'
            ? 'bg-light-secondary-container text-light-on-secondary-container'
            : 'bg-light-surface-container text-light-on-surface-variant';

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-label text-label-sm whitespace-nowrap ${toneCls}`}
    >
      {meta.value === 'HOSPITAL' && (
        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
          medical_services
        </span>
      )}
      <span>{t(`wt_${meta.value}`)}</span>
    </span>
  );
};
