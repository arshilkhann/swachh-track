import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ScreenRoute } from '../types';
import { maskMobileNumber } from '../utils/masking';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NotificationBellButton, NotificationDrawerModal } from './NotificationCenter';
import { ProfileModal } from './ProfileModal';

interface MobilePortalShellProps {
  portal: 'citizen' | 'driver';
  title: string;
  subtitle: string;
  backRoute?: ScreenRoute;
  backLabel?: string;
  activeTab?:
    | 'dashboard'
    | 'track'
    | 'submit'
    | 'complaints'
    | 'event'
    | 'hotspots'
    | 'awareness'
    | 'tasks'
    | 'scan'
    | 'profile';
  showBottomNav?: boolean;
  children: React.ReactNode;
}

export const MobilePortalShell: React.FC<MobilePortalShellProps> = ({
  portal,
  title,
  subtitle,
  backRoute,
  backLabel,
  activeTab,
  showBottomNav = true,
  children,
}) => {
  const { currentUser, navigate, logout, t } = useApp();
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDriver = portal === 'driver';

  const navItems: {
    key: NonNullable<MobilePortalShellProps['activeTab']>;
    route: ScreenRoute;
    icon: string;
    label: string;
  }[] = isDriver
    ? [
        { key: 'tasks', route: 'driver-tasks', icon: 'task_alt', label: t('navMyTasks') },
        { key: 'scan', route: 'driver-scan', icon: 'qr_code_scanner', label: t('navStopQrCheckIn') },
      ]
    : [
        { key: 'dashboard', route: 'citizen-dashboard', icon: 'home', label: t('navHome') },
        { key: 'track', route: 'citizen-track', icon: 'local_shipping', label: t('navTrack') },
        { key: 'hotspots', route: 'citizen-hotspots', icon: 'share_location', label: t('navHotspots') },
        { key: 'submit', route: 'citizen-submit', icon: 'add_circle', label: t('navReportIssue') },
        { key: 'complaints', route: 'citizen-complaints', icon: 'list_alt', label: t('navMyComplaints') },
        { key: 'event', route: 'citizen-event-pickup', icon: 'celebration', label: t('navEventPickup') },
        { key: 'awareness', route: 'citizen-awareness', icon: 'eco', label: t('navAwareness') },
      ];

  const userName = currentUser?.name || (isDriver ? 'Santosh Pawar' : 'Priya Deshmukh');
  const userScope = currentUser?.scope || (isDriver ? 'DRV-104 · MH-15-GV-4821' : 'Ward 04 · Ramkund Gate');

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
                {isDriver ? 'local_shipping' : 'recycling'}
              </span>
            </div>
            <div>
              <p className="font-headline text-title-md text-on-navy leading-none">{t('appBrand')}</p>
              <p className="text-body-sm text-on-navy-container mt-0.5">
                {isDriver ? t('portalDriverSub') : t('portalCitizenSub')}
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
          aria-label={isDriver ? 'Driver web navigation' : 'Citizen web navigation'}
          className="p-3 flex flex-col gap-1"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(item.route);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded font-label text-label-lg transition-colors text-left ${
                  isActive
                    ? 'bg-navy-container text-on-navy'
                    : 'text-on-navy-container hover:bg-navy-container/60 hover:text-on-navy'
                }`}
              >
                <span
                  className="material-symbols-outlined text-title-md shrink-0"
                  style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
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
        >
          <p className="font-label text-label-md text-on-navy truncate">{userName}</p>
          <p className="text-body-sm text-on-navy-container truncate">{userScope}</p>
        </button>
        <button
          type="button"
          onClick={logout}
          aria-label="Sign out"
          title="Sign out"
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
      {/* Desktop Web Sidebar */}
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

      {/* Main Web Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-4 lg:px-8 py-3.5 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded border border-light-outline-variant text-navy hover:bg-light-surface-container-low shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                menu
              </span>
            </button>

            {backRoute && (
              <button
                type="button"
                onClick={() => navigate(backRoute)}
                aria-label={backLabel || t('back')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-light-outline-variant text-navy hover:bg-light-surface-container-low font-label text-label-sm shrink-0"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  arrow_back
                </span>
                <span className="hidden sm:inline">{backLabel || t('back')}</span>
              </button>
            )}

            <div className="min-w-0">
              <h1 className="font-headline text-title-lg lg:text-headline-md text-navy leading-tight truncate">
                {title}
              </h1>
              <p className="text-body-sm text-light-on-surface-variant truncate">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <NotificationBellButton variant="light" onClick={() => setShowNotifDrawer(true)} />
            <LanguageSwitcher variant="light" />
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              aria-label="Open account profile"
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-navy hover:bg-light-surface-container-low font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                account_circle
              </span>
              <span className="max-w-[140px] truncate">{userName}</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main
          className={`flex-1 w-full max-w-7xl mx-auto px-4 lg:px-8 py-6 flex flex-col gap-6 ${
            showBottomNav ? 'pb-24 lg:pb-8' : 'pb-10'
          }`}
        >
          {children}
        </main>

        {/* Mobile-Only Bottom Navigation */}
        {showBottomNav && portal === 'citizen' && (
          <nav
            aria-label="Citizen mobile navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 bg-light-surface-container-lowest border-t border-light-outline-variant grid grid-cols-5 z-20"
          >
            <button
              type="button"
              onClick={() => navigate('citizen-dashboard')}
              aria-current={activeTab === 'dashboard' ? 'page' : undefined}
              className={`py-2.5 flex flex-col items-center gap-0.5 ${
                activeTab === 'dashboard'
                  ? 'text-light-primary'
                  : 'text-light-on-surface-variant hover:text-navy'
              }`}
            >
              <span
                className="material-symbols-outlined text-title-lg"
                style={activeTab === 'dashboard' ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                home
              </span>
              <span className="font-label text-[10px]">{t('navHome')}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('citizen-track')}
              aria-current={activeTab === 'track' ? 'page' : undefined}
              className={`py-2.5 flex flex-col items-center gap-0.5 ${
                activeTab === 'track'
                  ? 'text-light-primary'
                  : 'text-light-on-surface-variant hover:text-navy'
              }`}
            >
              <span
                className="material-symbols-outlined text-title-lg"
                style={activeTab === 'track' ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                local_shipping
              </span>
              <span className="font-label text-[10px]">{t('navTrack')}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('citizen-submit')}
              aria-current={activeTab === 'submit' ? 'page' : undefined}
              className={`py-2.5 flex flex-col items-center gap-0.5 ${
                activeTab === 'submit'
                  ? 'text-light-primary'
                  : 'text-light-on-surface-variant hover:text-navy'
              }`}
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                add_circle
              </span>
              <span className="font-label text-[10px]">{t('navReportShort')}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('citizen-complaints')}
              aria-current={activeTab === 'complaints' ? 'page' : undefined}
              className={`py-2.5 flex flex-col items-center gap-0.5 ${
                activeTab === 'complaints'
                  ? 'text-light-primary'
                  : 'text-light-on-surface-variant hover:text-navy'
              }`}
            >
              <span
                className="material-symbols-outlined text-title-lg"
                style={activeTab === 'complaints' ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                list_alt
              </span>
              <span className="font-label text-[10px]">{t('navComplaintsShort')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="py-2.5 flex flex-col items-center gap-0.5 text-light-on-surface-variant hover:text-navy"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                person
              </span>
              <span className="font-label text-[10px]">{t('navProfile')}</span>
            </button>
          </nav>
        )}

        {showBottomNav && portal === 'driver' && (
          <nav
            aria-label="Driver mobile navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 bg-light-surface-container-lowest border-t border-light-outline-variant grid grid-cols-3 z-20"
          >
            <button
              type="button"
              onClick={() => navigate('driver-tasks')}
              aria-current={activeTab === 'tasks' ? 'page' : undefined}
              className={`py-2.5 flex flex-col items-center gap-0.5 ${
                activeTab === 'tasks'
                  ? 'text-light-primary'
                  : 'text-light-on-surface-variant hover:text-navy'
              }`}
            >
              <span
                className="material-symbols-outlined text-title-lg"
                style={activeTab === 'tasks' ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                task_alt
              </span>
              <span className="font-label text-label-sm">{t('navMyTasks')}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('driver-scan')}
              aria-current={activeTab === 'scan' ? 'page' : undefined}
              className={`py-2.5 flex flex-col items-center gap-0.5 ${
                activeTab === 'scan'
                  ? 'text-light-primary'
                  : 'text-light-on-surface-variant hover:text-navy'
              }`}
            >
              <span
                className="material-symbols-outlined text-title-lg"
                style={activeTab === 'scan' ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                qr_code_scanner
              </span>
              <span className="font-label text-label-sm">{t('navScanQrShort')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="py-2.5 flex flex-col items-center gap-0.5 text-light-on-surface-variant hover:text-navy"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                person
              </span>
              <span className="font-label text-label-sm">{t('navProfile')}</span>
            </button>
          </nav>
        )}

        {/* Account / Profile Edit Modal */}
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
    </div>
  );
};
