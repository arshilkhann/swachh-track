import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ScreenRoute } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NotificationBellButton, NotificationDrawerModal } from './NotificationCenter';
import { ProfileModal } from './ProfileModal';

interface StaffSidebarShellProps {
  mode: 'supervisor' | 'admin';
  activeRoute: ScreenRoute;
  title: string;
  subtitle?: string;
  headerLeft?: React.ReactNode;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export const StaffSidebarShell: React.FC<StaffSidebarShellProps> = ({
  mode,
  activeRoute,
  title,
  subtitle,
  headerLeft,
  headerActions,
  children,
}) => {
  const { currentUser, complaints, navigate, logout, t } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const activeQueueCount = complaints.filter(
    (c) => c.status !== 'RESOLVED' && c.status !== 'REJECTED'
  ).length;
  const pendingVerifyCount = complaints.filter(
    (c) => c.status === 'PENDING_VERIFICATION'
  ).length;

  const isAdmin = mode === 'admin';

  const supervisorItems: {
    route: ScreenRoute;
    icon: string;
    label: string;
    badge?: number;
    badgeTone?: 'primary' | 'warning';
  }[] = [
    { route: 'supervisor-dashboard', icon: 'dashboard', label: t('nav_ops') },
    {
      route: 'supervisor-queue',
      icon: 'inbox',
      label: t('nav_queue'),
      badge: activeQueueCount,
      badgeTone: 'primary',
    },
    { route: 'supervisor-review', icon: 'assignment_ind', label: t('nav_review') },
    {
      route: 'supervisor-verify',
      icon: 'fact_check',
      label: t('nav_verify'),
      badge: pendingVerifyCount,
      badgeTone: 'warning',
    },
    { route: 'supervisor-hotspots', icon: 'share_location', label: t('navHotspots') },
    { route: 'admin-reports', icon: 'bar_chart', label: t('nav_reports') },
  ];

  const adminItems: {
    route: ScreenRoute;
    icon: string;
    label: string;
    badge?: number;
    badgeTone?: 'primary' | 'warning';
  }[] = [
    { route: 'admin-master', icon: 'database', label: t('nav_master') },
    { route: 'admin-hotspots', icon: 'share_location', label: t('navHotspots') },
    { route: 'admin-reports', icon: 'analytics', label: t('nav_rep') },
    { route: 'admin-audit', icon: 'policy', label: t('nav_audit') },
  ];

  const navItems = isAdmin ? adminItems : supervisorItems;
  const userName = currentUser?.name || (isAdmin ? 'Sunita Jadhav' : 'Rajesh Kulkarni');
  const userSubtitle = isAdmin ? t('role_adm') : t('role_sup');

  const sidebarContent = (
    <>
      <div>
        <div className="p-5 border-b border-navy-container flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="flex items-center gap-3 text-left hover:opacity-90 transition-opacity"
          >
            <div className="w-9 h-9 rounded bg-light-primary-container flex items-center justify-center text-light-on-primary-container shrink-0">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {isAdmin ? 'admin_panel_settings' : 'recycling'}
              </span>
            </div>
            <div>
              <p className="font-headline text-title-md text-on-navy leading-none">{t('appBrand')}</p>
              <p className="text-body-sm text-on-navy-container mt-0.5">
                {isAdmin ? t('portal_adm') : t('portal_sup')}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded text-on-navy-container hover:bg-navy-container"
            aria-label="Close navigation"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <nav
          aria-label={isAdmin ? 'Admin navigation' : 'Supervisor navigation'}
          className="p-3 flex flex-col gap-1"
        >
          {navItems.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(item.route);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded font-label text-label-lg transition-colors text-left ${
                  isActive
                    ? 'bg-navy-container text-on-navy'
                    : 'text-on-navy-container hover:bg-navy-container/60 hover:text-on-navy'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-label-sm tabular-nums shrink-0 ${
                      item.badgeTone === 'warning'
                        ? 'bg-warning text-on-warning'
                        : 'bg-light-primary-container text-light-on-primary-container'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-navy-container flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setShowProfileModal(true)}
          className="min-w-0 text-left hover:opacity-90 flex-1"
          title={t('editProfileBtn')}
        >
          <p className="font-label text-label-md text-on-navy truncate">{userName}</p>
          <p className="text-body-sm text-on-navy-container truncate">{userSubtitle}</p>
        </button>
        <button
          type="button"
          onClick={logout}
          aria-label="Sign out"
          className="p-1.5 rounded hover:bg-navy-container text-on-navy-container hover:text-on-navy shrink-0"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            logout
          </span>
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-light-background text-light-on-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-navy text-on-navy min-h-screen shrink-0 flex-col justify-between border-r border-navy-container sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-navy text-on-navy min-h-screen flex flex-col justify-between z-50">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-4 lg:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded border border-light-outline-variant text-navy hover:bg-light-surface-container-low"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                menu
              </span>
            </button>
            {headerLeft}
            <div className="min-w-0">
              {typeof title === 'string' && !headerLeft ? (
                <h1 className="font-headline text-headline-md text-navy truncate">{title}</h1>
              ) : (
                headerLeft ? null : (
                  <h1 className="font-headline text-headline-md text-navy truncate">{title}</h1>
                )
              )}
              {subtitle && !headerLeft && (
                <p className="text-body-sm text-light-on-surface-variant">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <NotificationBellButton variant="light" onClick={() => setShowNotifDrawer(true)} />
            <LanguageSwitcher variant="light" />
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              aria-label={t('accountProfile')}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-navy hover:bg-light-surface-container-low font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                account_circle
              </span>
              <span className="max-w-[140px] truncate">{userName}</span>
            </button>
            {headerActions}
          </div>
        </header>

        <main className="p-4 lg:p-6 flex flex-col gap-6">{children}</main>
      </div>

      <ProfileModal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        showSessionActions={true}
      />

      <NotificationDrawerModal
        open={showNotifDrawer}
        onClose={() => setShowNotifDrawer(false)}
      />
    </div>
  );
};
