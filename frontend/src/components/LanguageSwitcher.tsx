import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Language } from '../types';

interface LanguageSwitcherProps {
  variant?: 'navy' | 'light';
}

const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी (Hindi)' },
  { code: 'mr', label: 'मराठी (Marathi)' },
];

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ variant = 'light' }) => {
  const { lang, setLang } = useApp();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  const shortCode = lang === 'hi' ? 'हि' : lang === 'mr' ? 'म' : 'EN';

  const buttonClass =
    variant === 'navy'
      ? 'px-2.5 py-2 rounded bg-navy-container border border-light-outline/30 text-on-navy hover:bg-navy-container/80 inline-flex items-center gap-1.5 justify-center transition-colors'
      : 'px-2.5 py-2 rounded bg-light-surface-container border border-light-outline-variant text-navy hover:bg-light-surface-container-high inline-flex items-center gap-1.5 justify-center transition-colors';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Change language"
        aria-expanded={open}
        className={buttonClass}
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          translate
        </span>
        <span className="font-label text-label-sm leading-none">{shortCode}</span>
      </button>
      {open && (
        <div
          className="absolute right-0 mt-1.5 w-36 rounded bg-light-surface-container-lowest border border-light-outline-variant shadow-lg py-1 z-30"
          role="menu"
        >
          {LANGUAGES.map((item) => {
            const active = lang === item.code;
            return (
              <button
                key={item.code}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLang(item.code);
                  setOpen(false);
                }}
                className={
                  active
                    ? 'w-full text-left px-3 py-2 font-label text-label-md bg-light-secondary-container text-navy'
                    : 'w-full text-left px-3 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low'
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
