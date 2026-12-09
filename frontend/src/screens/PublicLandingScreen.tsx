import React from 'react';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { ResilientImage } from '../components/ResilientImage';
import { STITCH_IMAGES } from '../constants/assets';
import { useApp } from '../context/AppContext';

export const PublicLandingScreen: React.FC = () => {
  const { currentUser, navigate, t } = useApp();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      {/* Public Header */}
      <header className="bg-navy text-on-navy border-b border-navy-container">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded bg-light-primary-container flex items-center justify-center text-light-on-primary-container shrink-0">
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                recycling
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-headline text-title-lg text-on-navy leading-tight truncate">
                {t('appBrand')}
              </p>
              <p className="text-body-sm text-on-navy-container truncate">
                {t('nmcOpsSub')}
              </p>
            </div>
          </div>

          <nav aria-label="Public navigation" className="flex items-center gap-3 shrink-0">
            <LanguageSwitcher variant="navy" />
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hidden md:inline-block px-3 py-2 rounded text-label-lg text-on-navy-container hover:text-on-navy transition-colors whitespace-nowrap shrink-0"
            >
              {t('navHow')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('portals')}
              className="hidden md:inline-block px-3 py-2 rounded text-label-lg text-on-navy-container hover:text-on-navy transition-colors whitespace-nowrap shrink-0"
            >
              {t('navPortals')}
            </button>
            <button
              type="button"
              onClick={() => navigate('auth', { authMode: 'signin' })}
              className="px-4 py-2 rounded bg-light-surface-container-lowest text-navy font-label text-label-lg hover:bg-light-surface-container-low transition-colors whitespace-nowrap shrink-0"
            >
              {t('signIn')}
            </button>
            <button
              type="button"
              onClick={() => navigate('auth', { authMode: 'register' })}
              className="hidden sm:inline-block px-4 py-2 rounded bg-light-primary-container text-light-on-primary-container font-label text-label-lg hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              {t('register')}
            </button>
          </nav>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-light-surface-container-lowest border-b border-light-outline-variant">
          <div className="max-w-6xl mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 flex flex-col gap-5">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container">
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                  verified_user
                </span>
                <span className="font-label text-label-md">
                  {t('heroBadge')}
                </span>
              </div>

              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-navy text-balance">
                {t('heroTitle')}
              </h1>

              <p className="text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
                {t('heroDesc')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('auth', { authMode: 'register' })}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    add_circle
                  </span>
                  <span>{t('heroCtaRegister')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('auth', { authMode: 'signin' })}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors"
                >
                  <span>{t('heroCtaSignIn')}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-md overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
                <ResilientImage
                  src={STITCH_IMAGES.heroCivicNashik.primary}
                  fallbackSrc={STITCH_IMAGES.heroCivicNashik.fallback}
                  alt="Clean tree-lined municipal avenue in Nashik in morning sunlight"
                  className="w-full h-64 object-cover"
                />
                <div className="p-4 bg-light-surface-container-lowest border-t border-light-outline-variant flex items-center justify-between gap-4">
                  <div>
                    <p className="font-label text-label-md text-navy">{t('heroCardTitle')}</p>
                    <p className="text-body-sm text-light-on-surface-variant">
                      {t('heroCardSub')}
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm px-2.5 py-1 rounded bg-light-secondary-container text-light-on-secondary-container tabular-nums shrink-0">
                    NMC-2026
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-12">
          <div className="mb-8">
            <h2 className="font-headline text-headline-md text-navy mb-2">
              {t('howTitle')}
            </h2>
            <p className="text-body-md text-light-on-surface-variant max-w-prose">
              {t('howSub')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            <article className="h-full rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
              <div className="w-10 h-10 rounded bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
                <span className="material-symbols-outlined" aria-hidden="true">
                  edit_document
                </span>
              </div>
              <h3 className="font-title text-title-md text-navy">{t('step1Title')}</h3>
              <p className="text-body-md text-light-on-surface-variant">
                {t('step1Desc')}
              </p>
            </article>

            <article className="h-full rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
              <div className="w-10 h-10 rounded bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
                <span className="material-symbols-outlined" aria-hidden="true">
                  assignment_ind
                </span>
              </div>
              <h3 className="font-title text-title-md text-navy">{t('step2Title')}</h3>
              <p className="text-body-md text-light-on-surface-variant">
                {t('step2Desc')}
              </p>
            </article>

            <article className="h-full rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
              <div className="w-10 h-10 rounded bg-warning-container text-on-warning-container flex items-center justify-center">
                <span className="material-symbols-outlined" aria-hidden="true">
                  local_shipping
                </span>
              </div>
              <h3 className="font-title text-title-md text-navy">{t('step3Title')}</h3>
              <p className="text-body-md text-light-on-surface-variant">
                {t('step3Desc')}
              </p>
            </article>

            <article className="h-full rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
              <div className="w-10 h-10 rounded bg-success-container text-on-success-container flex items-center justify-center">
                <span className="material-symbols-outlined" aria-hidden="true">
                  verified
                </span>
              </div>
              <h3 className="font-title text-title-md text-navy">
                {t('step4Title')}
              </h3>
              <p className="text-body-md text-light-on-surface-variant">
                {t('step4Desc')}
              </p>
            </article>
          </div>
        </section>

        {/* Public Services & Authenticated Access */}
        <section
          id="portals"
          className="bg-light-surface-container-low border-t border-light-outline-variant py-12"
        >
          <div className="max-w-6xl mx-auto px-6">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-headline text-headline-md text-navy mb-1">
                  {t('servicesTitle')}
                </h2>
                <p className="text-body-md text-light-on-surface-variant">
                  {t('servicesSub')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="font-label text-label-md text-light-primary mb-1">
                    {t('card1Tag')}
                  </p>
                  <h3 className="font-title text-title-md text-navy mb-1.5">
                    {t('card1Title')}
                  </h3>
                  <p className="text-body-sm text-light-on-surface-variant">
                    {t('card1Desc')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    currentUser?.role === 'CITIZEN'
                      ? navigate('citizen-dashboard')
                      : navigate('auth', { authMode: 'register' })
                  }
                  className="text-left text-label-md text-light-primary hover:underline inline-flex items-center gap-1 font-label"
                >
                  <span>
                    {currentUser?.role === 'CITIZEN'
                      ? t('card1CtaDash')
                      : t('register')}
                  </span>
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>

              <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="font-label text-label-md text-success mb-1">
                    {t('card2Tag')}
                  </p>
                  <h3 className="font-title text-title-md text-navy mb-1.5">
                    {t('card2Title')}
                  </h3>
                  <p className="text-body-sm text-light-on-surface-variant">
                    {t('card2Desc')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    currentUser?.role === 'CITIZEN'
                      ? navigate('citizen-track')
                      : navigate('auth', { authMode: 'signin' })
                  }
                  className="text-left text-label-md text-light-primary hover:underline inline-flex items-center gap-1 font-label"
                >
                  <span>
                    {currentUser?.role === 'CITIZEN'
                      ? t('card2CtaTrack')
                      : t('card2CtaSignIn')}
                  </span>
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>

              <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="font-label text-label-md text-light-secondary mb-1">
                    {t('card3Tag')}
                  </p>
                  <h3 className="font-title text-title-md text-navy mb-1.5">
                    {t('card3Title')}
                  </h3>
                  <p className="text-body-sm text-light-on-surface-variant">
                    {t('card3Desc')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('auth', { authMode: 'signin' })}
                  className="text-left text-label-md text-light-primary hover:underline inline-flex items-center gap-1 font-label"
                >
                  <span>{t('card3Cta')}</span>
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    lock
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-light-surface-container-lowest border-t border-light-outline-variant py-6">
        <div className="max-w-6xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-body-sm text-light-on-surface-variant">
          <p>{t('footerLeft')}</p>
          <p>{t('footerRight')}</p>
        </div>
      </footer>
    </div>
  );
};
