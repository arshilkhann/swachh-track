import React, { useEffect, useState } from 'react';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { maskMobileNumber } from '../utils/masking';

export const AuthPortalScreen: React.FC = () => {
  const { authInitialMode, navigate, login, registerCitizen, t } = useApp();
  const [mode, setMode] = useState<'signin' | 'register'>(authInitialMode);

  // Sign-in form state
  const [email, setEmail] = useState('priya.deshmukh@nashik.example');
  const [password, setPassword] = useState('password123');
  const [showSignInPwd, setShowSignInPwd] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Citizen registration state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [showRegPhone, setShowRegPhone] = useState(false);
  const [isPhoneFocused, setIsPhoneFocused] = useState(false);
  const [regPassword, setRegPassword] = useState('');
  const [showRegPwd, setShowRegPwd] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  useEffect(() => {
    setMode(authInitialMode);
  }, [authInitialMode]);

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const res = login(email, password);
    if (!res.ok) {
      setAuthError(res.error || 'Invalid email or password');
    } else {
      setAuthError(null);
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = regEmail.trim().toLowerCase();
    const digitsOnly = regPhone.replace(/\D/g, '');

    if (!regName.trim() || !cleanEmail || digitsOnly.length < 10 || regPassword.length < 8) {
      setRegError(t('regIncompleteErr'));
      return;
    }

    const res = registerCitizen({
      name: regName,
      email: regEmail,
      phone: regPhone,
      password: regPassword,
    });
    if (!res.ok) {
      setRegError(res.error || 'Unable to complete registration.');
    } else {
      setRegError(null);
    }
  };

  const testDirectory: { role: UserRole; label: string; email: string }[] = [
    { role: 'CITIZEN', label: 'Citizen · Priya Deshmukh', email: 'priya.deshmukh@nashik.example' },
    { role: 'DRIVER', label: 'Driver · Santosh Pawar', email: 'santosh.pawar@nmc.gov.in' },
    { role: 'SUPERVISOR', label: 'Supervisor · Rajesh Kulkarni', email: 'rajesh.kulkarni@nmc.gov.in' },
    { role: 'ADMIN', label: 'Admin · Sunita Jadhav', email: 'sunita.jadhav@nmc.gov.in' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      {/* Civic Web Header */}
      <header className="bg-navy text-on-navy border-b border-navy-container">
        <div className="max-w-5xl mx-auto px-4 lg:px-6 py-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="flex items-center gap-3 text-on-navy text-left hover:opacity-90 transition-opacity"
          >
            <div className="w-9 h-9 rounded bg-light-primary-container flex items-center justify-center text-light-on-primary-container shrink-0">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                recycling
              </span>
            </div>
            <div>
              <p className="font-headline text-title-md text-on-navy leading-none">{t('appBrand')}</p>
              <p className="text-body-sm text-on-navy-container mt-0.5">
                {t('civicWebPortalSub')}
              </p>
            </div>
          </button>
          <LanguageSwitcher variant="navy" />
        </div>
      </header>

      <main className="flex-1 px-4 lg:px-6 py-8 lg:py-12 max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Civic Overview Panel */}
        <aside className="hidden lg:flex lg:col-span-5 flex-col gap-5 rounded bg-light-surface-container-lowest border border-light-outline-variant p-6 shadow-sm">
          <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container">
            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
              verified_user
            </span>
            <span className="font-label text-label-sm">{t('authGatewayBadge')}</span>
          </div>
          <div>
            <h2 className="font-headline text-headline-md text-navy">
              {t('authGatewayTitle')}
            </h2>
            <p className="text-body-md text-light-on-surface-variant mt-2">
              {t('authGatewayDesc')}
            </p>
          </div>
          <ul className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant text-body-sm text-light-on-surface">
            <li className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-light-primary text-title-md shrink-0" aria-hidden="true">
                local_shipping
              </span>
              <span>{t('authFeat1')}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-light-primary text-title-md shrink-0" aria-hidden="true">
                qr_code_scanner
              </span>
              <span>{t('authFeat2')}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-light-primary text-title-md shrink-0" aria-hidden="true">
                shield_person
              </span>
              <span>{t('authFeat3')}</span>
            </li>
          </ul>
        </aside>

        <div className="lg:col-span-7 max-w-lg w-full mx-auto lg:max-w-none flex flex-col gap-5">
        {/* Auth Mode Tabs */}
        <div
          className="grid grid-cols-2 p-1 rounded bg-light-surface-container border border-light-outline-variant"
          role="tablist"
          aria-label="Authentication mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => {
              setMode('signin');
              setAuthError(null);
            }}
            className={
              mode === 'signin'
                ? 'py-2 px-3 rounded-sm bg-light-surface-container-lowest text-navy font-label text-label-lg shadow-sm'
                : 'py-2 px-3 rounded-sm text-light-on-surface-variant font-label text-label-lg hover:text-light-on-surface'
            }
          >
            {t('signInTab')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setRegError(null);
            }}
            className={
              mode === 'register'
                ? 'py-2 px-3 rounded-sm bg-light-surface-container-lowest text-navy font-label text-label-lg shadow-sm'
                : 'py-2 px-3 rounded-sm text-light-on-surface-variant font-label text-label-lg hover:text-light-on-surface'
            }
          >
            {t('registerTab')}
          </button>
        </div>

        {/* Sign In Panel (Unified RBAC Gateway) */}
        {mode === 'signin' && (
          <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 shadow-sm">
            <div>
              <h1 className="font-headline text-headline-lg-mobile text-navy">
                {t('signInTitle')}
              </h1>
              <p className="text-body-md text-light-on-surface-variant">{t('signInSub')}</p>
            </div>

            {authError && (
              <div
                className="rounded bg-light-error-container border border-light-error/30 p-3 flex items-start gap-2.5"
                role="alert"
              >
                <span
                  className="material-symbols-outlined text-light-on-error-container text-title-md shrink-0"
                  aria-hidden="true"
                >
                  error
                </span>
                <div>
                  <p className="font-label text-label-md text-light-on-error-container">
                    {authError}
                  </p>
                  <p className="text-body-sm text-light-on-error-container">
                    {t('authCheckCreds')}
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSignIn} className="flex flex-col gap-4" noValidate>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  {t('emailAddress')}
                </span>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined absolute left-3 text-light-outline text-title-md pointer-events-none"
                    aria-hidden="true"
                  >
                    mail
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    inputMode="email"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-3 py-2.5 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">{t('passwordLabel')}</span>
                <div className="relative flex items-center">
                  <input
                    type={showSignInPwd ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-11 py-2.5 text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignInPwd((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-2 p-1.5 rounded text-light-outline hover:text-light-on-surface"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {showSignInPwd ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </label>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors"
              >
                <span>{t('signInBtn')}</span>
              </button>
            </form>

            {/* Collapsible Sandbox Test Directory (autofills login form instead of bypassing auth) */}
            <details className="pt-3 border-t border-light-outline-variant text-body-sm">
              <summary className="cursor-pointer font-label text-label-md text-light-secondary hover:text-navy select-none">
                {t('sandboxSummary')}
              </summary>
              <div className="mt-2.5 flex flex-col gap-1.5">
                <p className="text-[12px] text-light-on-surface-variant">
                  {t('sandboxDesc')}
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {testDirectory.map((acc) => (
                    <button
                      key={acc.role}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword('password123');
                        setAuthError(null);
                      }}
                      className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary flex items-center justify-between gap-2 text-left transition-colors"
                    >
                      <span className="font-label text-label-sm text-navy">{acc.label}</span>
                      <span className="font-mono text-[11px] text-light-outline truncate">
                        {acc.email}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </details>

            <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between text-body-sm">
              <button
                type="button"
                onClick={() =>
                  setAuthError((prev) => (prev ? null : 'Invalid email or password'))
                }
                className="text-light-primary hover:underline font-label text-label-md"
              >
                {t('previewError')}
              </button>
              <span className="text-light-on-surface-variant">{t('roleVerifiedSession')}</span>
            </div>
          </section>
        )}

        {/* Citizen Registration Panel */}
        {mode === 'register' && (
          <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 shadow-sm">
            <div>
              <h1 className="font-headline text-headline-lg-mobile text-navy">
                {t('regTitle')}
              </h1>
              <p className="text-body-md text-light-on-surface-variant">
                {t('regSub')}
              </p>
            </div>

            {regError && (
              <div
                className="rounded bg-light-error-container border border-light-error/30 p-3 text-body-sm text-light-on-error-container"
                role="alert"
              >
                {regError}
              </div>
            )}

            <form onSubmit={handleRegister} className="flex flex-col gap-3.5" noValidate>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">{t('fullName')}</span>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g., Priya Deshmukh"
                  required
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  {t('emailAddress')}
                </span>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined absolute left-3 text-light-outline text-title-md pointer-events-none"
                    aria-hidden="true"
                  >
                    mail
                  </span>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="you@nashik.example"
                    required
                    inputMode="email"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-3 py-2.5 text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  {t('mobileNumber')}
                </span>
                <div className="relative flex items-center">
                  <input
                    type={showRegPhone || isPhoneFocused ? 'tel' : 'password'}
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    onFocus={() => setIsPhoneFocused(true)}
                    onBlur={() => setIsPhoneFocused(false)}
                    placeholder="+91 98230 00000"
                    inputMode="tel"
                    required
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-11 py-2.5 text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPhone((v) => !v)}
                    aria-label={showRegPhone ? 'Mask mobile number' : 'Show mobile number'}
                    className="absolute right-2 p-1.5 rounded text-light-outline hover:text-light-on-surface"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {showRegPhone ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                {regPhone.replace(/\D/g, '').length >= 4 && (
                  <span className="text-body-sm text-light-on-surface-variant">
                    {t('savedContact')}{' '}
                    <span className="font-mono text-navy">{maskMobileNumber(regPhone)}</span>
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">{t('passwordLabel')}</span>
                <div className="relative flex items-center">
                  <input
                    type={showRegPwd ? 'text' : 'password'}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    required
                    autoComplete="new-password"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-11 py-2.5 text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPwd((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-2 p-1.5 rounded text-light-outline hover:text-light-on-surface"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {showRegPwd ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                <span className="text-body-sm text-light-on-surface-variant">
                  {t('passwordHint')}
                </span>
              </label>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  person_add
                </span>
                <span>{t('createCitizenBtn')}</span>
              </button>
            </form>
          </section>
        )}
        </div>
      </main>
    </div>
  );
};
