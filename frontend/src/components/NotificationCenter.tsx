import React from 'react';
import { useApp } from '../context/AppContext';
import { AppNotification } from '../types';

const severityStyles = (severity: AppNotification['severity'], t: (k: string) => string) => {
  switch (severity) {
    case 'critical':
      return {
        container: 'bg-light-error-container border-light-error/40 text-light-on-error-container',
        badge: 'bg-light-error text-light-on-error',
        badgeLabel: t('badgeCritical'),
        icon: 'gpp_maybe',
      };
    case 'warning':
      return {
        container: 'bg-warning-container border-warning/40 text-on-warning-container',
        badge: 'bg-warning text-on-warning',
        badgeLabel: t('badgeNearby'),
        icon: 'notifications_active',
      };
    case 'success':
      return {
        container: 'bg-success-container border-success/40 text-on-success-container',
        badge: 'bg-success text-on-success',
        badgeLabel: t('badgeArrived'),
        icon: 'local_shipping',
      };
    default:
      return {
        container: 'bg-light-secondary-container border-light-primary/20 text-navy',
        badge: 'bg-light-primary text-light-on-primary',
        badgeLabel: t('badgeInfo'),
        icon: 'info',
      };
  }
};

export const NotificationBellButton: React.FC<{
  variant?: 'navy' | 'light';
  onClick: () => void;
}> = ({ variant = 'light', onClick }) => {
  const { currentUser, notifications } = useApp();
  const role = currentUser?.role;

  const roleNotifications = role
    ? notifications.filter((n) => n.recipientRole === role)
    : [];
  const unreadCount = roleNotifications.filter((n) => !n.read).length;
  const hasUrgent = roleNotifications.some(
    (n) => !n.read && (n.severity === 'critical' || n.category === 'VEHICLE_NEARBY')
  );

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Notifications (${unreadCount} unread)`}
      className={`relative p-1.5 rounded transition-colors ${
        variant === 'navy'
          ? 'hover:bg-navy-container text-on-navy'
          : 'border border-light-outline-variant bg-light-surface-container-lowest text-navy hover:bg-light-surface-container-low'
      }`}
    >
      <span className="material-symbols-outlined text-title-md block" aria-hidden="true">
        {unreadCount > 0 ? 'notifications_active' : 'notifications'}
      </span>
      {unreadCount > 0 && (
        <span
          className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm ${
            hasUrgent ? 'bg-light-error text-light-on-error' : 'bg-light-primary text-light-on-primary'
          }`}
        >
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </button>
  );
};

export const NotificationDrawerModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const {
    currentUser,
    notifications,
    markNotificationRead,
    markAllNotificationsReadForRole,
    clearNotificationsForRole,
    navigate,
    t,
  } = useApp();

  if (!open || !currentUser) return null;

  const roleNotifications = notifications.filter((n) => n.recipientRole === currentUser.role);
  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-start sm:justify-end bg-navy/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notification-center-title"
    >
      <div className="w-full sm:max-w-md max-h-[85vh] rounded-t-lg sm:rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-xl flex flex-col overflow-hidden">
        <div className="bg-navy text-on-navy px-4 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              notifications_active
            </span>
            <div className="min-w-0">
              <h2 id="notification-center-title" className="font-title text-title-md text-on-navy">
                {t('alertsTitle')}
              </h2>
              <p className="text-[11px] text-on-navy-container truncate">
                {currentUser.role === 'CITIZEN'
                  ? t('alertsSubCitizen')
                  : currentUser.role === 'ADMIN'
                  ? t('alertsSubAdmin')
                  : t('alertsSubStaff')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="p-1 rounded hover:bg-navy-container text-on-navy shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Actions Bar */}
        <div className="px-4 py-2.5 bg-light-surface-container-low border-b border-light-outline-variant flex items-center justify-between gap-2">
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {unreadCount} {t('unreadLabel')} · {roleNotifications.length} {t('totalLabel')}
          </span>
          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsReadForRole(currentUser.role)}
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                {t('markAllRead')}
              </button>
            )}
            {roleNotifications.length > 0 && (
              <button
                type="button"
                onClick={() => clearNotificationsForRole(currentUser.role)}
                className="font-label text-label-sm text-light-outline hover:text-navy"
              >
                {t('clearAll')}
              </button>
            )}
          </div>
        </div>

        {/* Notification List */}
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5">
          {roleNotifications.length === 0 ? (
            <div className="py-10 px-4 text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-headline-lg text-light-outline">
                notifications_off
              </span>
              <p className="font-title text-title-sm text-navy">{t('allCaughtUp')}</p>
              <p className="text-body-sm text-light-on-surface-variant">
                {currentUser.role === 'CITIZEN'
                  ? t('alertsEmptyCitizen')
                  : t('alertsEmptyStaff')}
              </p>
            </div>
          ) : (
            roleNotifications.map((item) => {
              const st = severityStyles(item.severity, t);
              return (
                <article
                  key={item.id}
                  className={`rounded border p-3 flex flex-col gap-2 transition-colors ${
                    item.read
                      ? 'bg-light-surface-container-low/50 border-light-outline-variant opacity-80'
                      : st.container
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                        {st.icon}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded font-label text-[10px] ${st.badge}`}>
                        {item.category === 'SYSTEM_CRITICAL' && item.severity === 'critical'
                          ? t('badgeCritical')
                          : st.badgeLabel}
                      </span>
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-light-primary shrink-0" title={t('unreadLabel')} />
                      )}
                    </div>
                    <span className="font-mono text-[11px] opacity-80 tabular-nums shrink-0">
                      {item.timestampIst}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-title text-title-sm leading-snug">{item.title}</h3>
                    <p className="text-body-sm mt-0.5 opacity-95">{item.message}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {!item.read ? (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(item.id)}
                        className="text-[11px] font-label underline opacity-90 hover:opacity-100"
                      >
                        {t('markRead')}
                      </button>
                    ) : (
                      <span className="text-[11px] opacity-70">{t('readLabel')}</span>
                    )}

                    {item.actionRoute && (
                      <button
                        type="button"
                        onClick={() => {
                          markNotificationRead(item.id);
                          onClose();
                          navigate(item.actionRoute!);
                        }}
                        className="px-2.5 py-1 rounded bg-navy text-on-navy font-label text-[11px] hover:bg-navy-container"
                      >
                        {item.actionLabel || t('openLabel')}
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export const NotificationToast: React.FC = () => {
  const { currentUser, activeToast, dismissToast, markNotificationRead, navigate, t } = useApp();

  if (!activeToast || !currentUser || activeToast.recipientRole !== currentUser.role) {
    return null;
  }

  const st = severityStyles(activeToast.severity, t);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 pointer-events-auto"
    >
      <div
        className={`rounded-md border p-3.5 shadow-xl flex items-start gap-3 ${st.container}`}
      >
        <span className="material-symbols-outlined text-title-lg shrink-0 mt-0.5" aria-hidden="true">
          {st.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className={`px-1.5 py-0.5 rounded font-label text-[10px] ${st.badge}`}>
              {activeToast.category === 'VEHICLE_NEARBY' ? t('toastLiveVan') : t('toastSystemAlert')}
            </span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label={t('dismiss')}
              className="p-0.5 rounded opacity-80 hover:opacity-100"
            >
              <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                close
              </span>
            </button>
          </div>
          <p className="font-title text-title-sm mt-1">{activeToast.title}</p>
          <p className="text-body-sm mt-0.5 opacity-95">{activeToast.message}</p>
          {activeToast.actionRoute && (
            <button
              type="button"
              onClick={() => {
                markNotificationRead(activeToast.id);
                dismissToast();
                navigate(activeToast.actionRoute!);
              }}
              className="mt-2 px-2.5 py-1 rounded bg-navy text-on-navy font-label text-label-sm hover:bg-navy-container"
            >
              {activeToast.actionLabel || t('viewDetails')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
