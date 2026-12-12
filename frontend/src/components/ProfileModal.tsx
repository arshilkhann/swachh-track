import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { maskMobileNumber } from '../utils/masking';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  showSessionActions?: boolean;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  onClose,
  showSessionActions = true,
}) => {
  const { currentUser, wards, updateProfile, navigate, logout, t } = useApp();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [scope, setScope] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (open && currentUser) {
      setName(currentUser.name);
      setPhone(currentUser.phone || '');
      setScope(currentUser.scope);
      setNewPassword('');
      setError('');
      setSavedNotice(false);
      setEditing(false);
    }
  }, [open, currentUser]);

  if (!open || !currentUser) return null;

  const isCitizen = currentUser.role === 'CITIZEN';
  const wardOptions = wards.map((w) => `${w.code} · ${w.areas[0] || w.name}`);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice(false);
    const res = await updateProfile({
      name,
      phone,
      scope: isCitizen ? scope : currentUser.scope,
      password: newPassword,
    });
    if (!res.ok) {
      setError(res.error || 'Unable to update profile');
      return;
    }
    setSavedNotice(true);
    setEditing(false);
    setNewPassword('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-navy/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="w-full max-w-md rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-title-lg text-light-primary" aria-hidden="true">
              manage_accounts
            </span>
            <h2 id="profile-modal-title" className="font-title text-title-lg text-navy">
              {t('accountProfile')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="p-1 rounded text-light-outline hover:text-navy"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {savedNotice && (
          <div className="rounded bg-success-container border border-success/30 px-3 py-2 text-body-sm text-on-success-container flex items-center gap-2">
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
              check_circle
            </span>
            <span>{t('profileUpdatedMsg')}</span>
          </div>
        )}

        {!editing ? (
          <>
            <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-title text-title-md text-navy">{currentUser.name}</p>
                <span className="px-2 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                  {currentUser.role}
                </span>
              </div>
              <p className="text-body-sm text-light-on-surface-variant">{currentUser.email}</p>
              {currentUser.phone && (
                <p className="font-mono text-[12px] text-navy">
                  {t('mobileLabel')}: {maskMobileNumber(currentUser.phone)}
                </p>
              )}
              <p className="font-mono text-mono-sm text-light-primary mt-1">{currentUser.scope}</p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setSavedNotice(false);
                  setEditing(true);
                }}
                className="w-full py-2.5 px-4 rounded border border-light-primary text-light-primary font-label text-label-md hover:bg-light-primary/5 flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  edit
                </span>
                <span>{t('editProfileBtn')}</span>
              </button>

              {showSessionActions && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('landing');
                    }}
                    className="w-full py-2.5 px-4 rounded border border-light-outline-variant text-navy font-label text-label-md hover:bg-light-surface-container-low"
                  >
                    {t('publicPortalHome')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      logout();
                    }}
                    className="w-full py-2.5 px-4 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
                  >
                    {t('signOut')}
                  </button>
                </>
              )}
            </div>
          </>
        ) : (
          <form onSubmit={handleSave} className="flex flex-col gap-3">
            {error && (
              <div className="rounded bg-light-error-container border border-light-error/30 px-3 py-2 text-body-sm text-light-on-error-container">
                {error}
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-navy">{t('fullNameLabel')}</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-navy focus:outline-none focus:border-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-navy">{t('mobileLabel')}</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98230 11204"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-navy focus:outline-none focus:border-light-primary"
              />
            </label>

            {isCitizen && (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-navy">{t('preferredWardLabel')}</span>
                <select
                  value={wardOptions.includes(scope) ? scope : wardOptions[0]}
                  onChange={(e) => setScope(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-navy focus:outline-none focus:border-light-primary"
                >
                  {wardOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-navy">
                {t('newPasswordOptionalLabel')}
              </span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-navy focus:outline-none focus:border-light-primary"
              />
            </label>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setError('');
                }}
                className="flex-1 py-2.5 px-4 rounded border border-light-outline-variant text-navy font-label text-label-md hover:bg-light-surface-container-low"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
              >
                {t('saveProfileBtn')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
