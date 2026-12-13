import React, { useEffect, useRef, useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { ResilientImage } from '../components/ResilientImage';
import { STITCH_IMAGES } from '../constants/assets';
import { useApp } from '../context/AppContext';
import { WARD_COORDINATES, WASTE_TYPE_OPTIONS } from '../data/seedData';
import { WasteCategoryKey, WasteType } from '../types';
import { captureGeotaggedCameraFrame, verifyPhotoExifGps } from '../utils/exifGps';

export const SubmitComplaintScreen: React.FC = () => {
  const { wards, submitComplaint, deleteCitizenComplaint, navigate, t } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraPanelRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [categoryKey, setCategoryKey] = useState<WasteCategoryKey>('overflow');
  const [wasteType, setWasteType] = useState<WasteType>('DRY');
  const [description, setDescription] = useState('');
  const [ward, setWard] = useState(
    wards[0] ? `${wards[0].code} — ${wards[0].name}` : 'Ward 04 — Panchavati'
  );
  const [area, setArea] = useState('');
  const [latitude, setLatitude] = useState('19.9975');
  const [longitude, setLongitude] = useState('73.7898');

  // Strict geotag / camera-only start state (no default fake sample photo)
  const [hasPhoto, setHasPhoto] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [photoName, setPhotoName] = useState('');
  const [photoMeta, setPhotoMeta] = useState('');

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locking' | 'locked' | 'fallback'>('idle');
  const [showExifError, setShowExifError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<{ id: string; reference: string } | null>(null);
  const [confirmDeleteCreated, setConfirmDeleteCreated] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const categories: {
    key: WasteCategoryKey;
    label: string;
    categoryLabel: string;
    icon: string;
    iconColor: string;
  }[] = [
    {
      key: 'overflow',
      label: t('catOverflow'),
      categoryLabel: 'Overflowing Community Bin',
      icon: 'delete_sweep',
      iconColor: 'text-light-primary',
    },
    {
      key: 'missed',
      label: t('catMissed'),
      categoryLabel: 'Missed Door-to-Door Pickup',
      icon: 'local_shipping',
      iconColor: 'text-warning',
    },
    {
      key: 'dumping',
      label: t('catDumping'),
      categoryLabel: 'Illegal Open Dumping',
      icon: 'report_problem',
      iconColor: 'text-light-error',
    },
    {
      key: 'drain',
      label: t('catDrain'),
      categoryLabel: 'Blocked Drain',
      icon: 'water_damage',
      iconColor: 'text-light-secondary',
    },
    { key: 'debris', label: 'Construction debris', categoryLabel: 'Construction & Demolition Debris', icon: 'construction', iconColor: 'text-warning' },
    { key: 'animal', label: 'Biomedical waste', categoryLabel: 'Biomedical Hazard & Sanitization', icon: 'medical_services', iconColor: 'text-light-error' },
    { key: 'other', label: 'Other waste issue', categoryLabel: 'Other waste issue', icon: 'more_horiz', iconColor: 'text-light-primary' },
  ];

  const lockLiveGps = () => {
    const wardPrefix = ward.split(' — ')[0].trim();
    const fallbackCoords = WARD_COORDINATES[wardPrefix] || { lat: 19.9975, lng: 73.7898 };

    if (!navigator.geolocation) {
      setLatitude(fallbackCoords.lat.toFixed(4));
      setLongitude(fallbackCoords.lng.toFixed(4));
      setGpsStatus('fallback');
      return;
    }
    setGpsStatus('locking');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(4));
        setLongitude(pos.coords.longitude.toFixed(4));
        setGpsStatus('locked');
      },
      () => {
        setLatitude(fallbackCoords.lat.toFixed(4));
        setLongitude(fallbackCoords.lng.toFixed(4));
        setGpsStatus('fallback');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const openLiveGeotagCamera = async () => {
    setCameraError(null);
    setCameraOpen(true);
    lockLiveGps();

    window.setTimeout(() => {
      cameraPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(t('cameraUnavailableMsg'));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(t('cameraPermissionMsg'));
    }
  };

  const handleCaptureCameraFrame = () => {
    const video = videoRef.current;
    if (!video) return;
    const timestampIst = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const lat = latitude.trim() || '19.9975';
    const lng = longitude.trim() || '73.7898';
    const dataUrl = captureGeotaggedCameraFrame(video, {
      latitude: lat,
      longitude: lng,
      ward: `${ward.split(' — ')[0]} · ${area || 'Nashik'}`,
      timestampIst: `${timestampIst} IST`,
    });
    if (!dataUrl) {
      setCameraError(t('cameraFrameNotReady'));
      return;
    }
    setPhotoUrl(dataUrl);
    setPhotoName(`geotag_cam_${Date.now()}.jpg`);
    setPhotoMeta(`Live Camera Geotag (${lat}, ${lng}) · ${timestampIst} IST`);
    setHasPhoto(true);
    setShowExifError(null);
    setFormError(null);
    stopCamera();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const gpsResult = await verifyPhotoExifGps(file);
    if (!gpsResult.hasGps || !gpsResult.latitude || !gpsResult.longitude) {
      e.target.value = '';
      setHasPhoto(false);
      setPhotoUrl('');
      setPhotoName('');
      setPhotoMeta('');
      setShowExifError(t('noGpsRedirectError'));
      await openLiveGeotagCamera();
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
        setLatitude(gpsResult.latitude!);
        setLongitude(gpsResult.longitude!);
        setGpsStatus('locked');
        setPhotoUrl(reader.result);
        setPhotoName(file.name);
        setPhotoMeta(
          `${gpsResult.cameraModel || 'EXIF GPS'} · ${gpsResult.capturedAt || 'Verified'} · ${sizeMb} MB`
        );
        setHasPhoto(true);
        setShowExifError(null);
        setFormError(null);
        stopCamera();
      }
    };
    reader.readAsDataURL(file);
  };

  const [isSubmittingComplaint, setIsSubmittingComplaint] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !area.trim()) {
      setFormError('Please provide a complaint description and area/locality.');
      return;
    }
    if ((latitude.trim() && !longitude.trim()) || (!latitude.trim() && longitude.trim())) {
      setFormError('Provide both latitude and longitude together or leave both blank.');
      return;
    }
    if (!hasPhoto || !photoUrl) {
      setShowExifError(t('geotagPhotoRequiredError'));
      setFormError(t('geotagPhotoRequiredError'));
      void openLiveGeotagCamera();
      return;
    }

    setFormError(null);
    setIsSubmittingComplaint(true);
    try {
      const chosen = categories.find((c) => c.key === categoryKey) || categories[0];
      // Convert data-URL to File for upload
      let photoFile: File | null = null;
      if (photoUrl.startsWith('data:')) {
        try {
          const res = await fetch(photoUrl);
          const blob = await res.blob();
          photoFile = new File([blob], photoName || 'photo.jpg', { type: blob.type || 'image/jpeg' });
        } catch { /* will submit without file */ }
      }
      const created = await submitComplaint({
        categoryKey,
        categoryLabel: chosen.categoryLabel,
        wasteType,
        title: chosen.categoryLabel,
        description,
        ward,
        area,
        latitude,
        longitude,
        beforePhotoFile: photoFile,
        beforePhotoUrl: photoUrl,
        beforePhotoName: photoName,
        beforePhotoMeta: photoMeta,
      });
      setSubmittedRef({ id: created.id, reference: created.reference });
      setConfirmDeleteCreated(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? 'Failed to submit complaint. Please try again.';
      setFormError(msg);
    } finally {
      setIsSubmittingComplaint(false);
    }
  };

  return (
    <MobilePortalShell
      portal="citizen"
      title={t('pageTitleReport')}
      subtitle={t('nmcShort')}
      backRoute="citizen-dashboard"
      backLabel={t('backToDashboard')}
      activeTab="submit"
      showBottomNav={false}
    >
      {/* Confirmation Success State */}
      {submittedRef && (
        <section
          className="rounded bg-success-container border border-success/30 p-4 flex flex-col gap-3"
          role="status"
        >
          <div className="flex items-start gap-2.5">
            <span
              className="material-symbols-outlined text-on-success-container text-headline-sm shrink-0"
              aria-hidden="true"
            >
              check_circle
            </span>
            <div>
              <h2 className="font-title text-title-md text-on-success-container">
                {t('complaintSubmittedTitle')}
              </h2>
              <p className="text-body-sm text-on-success-container">
                {t('complaintSubmittedDesc')}
              </p>
            </div>
          </div>
          <div className="rounded bg-light-surface-container-lowest p-3 flex items-center justify-between border border-success/20">
            <span className="font-label text-label-md text-light-on-surface-variant">
              {t('referenceLabel')}
            </span>
            <span className="font-mono text-mono-md text-navy tabular-nums">
              {submittedRef.reference}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('citizen-detail', { complaintId: submittedRef.id })}
              className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded bg-success text-on-success font-label text-label-lg"
            >
              {t('trackComplaintBtn')}
            </button>
            {confirmDeleteCreated ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteCreated(false)}
                  className="px-3 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-navy font-label text-label-sm"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await deleteCitizenComplaint(submittedRef.id);
                    if (ok) {
                      setSubmittedRef(null);
                      setConfirmDeleteCreated(false);
                    }
                  }}
                  className="px-3 py-2.5 rounded bg-light-error text-light-on-error font-label text-label-sm"
                >
                  {t('confirmDeleteBtn')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteCreated(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded border border-light-error bg-light-surface-container-lowest text-light-error font-label text-label-md"
              >
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  delete
                </span>
                <span>{t('deleteComplaintBtn')}</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Complaint Form */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        noValidate
      >
        <div className="lg:col-span-7 rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 shadow-sm">
          {formError && (
            <div
              className="rounded bg-light-error-container border border-light-error/30 p-3 text-body-sm text-light-on-error-container"
              role="alert"
            >
              {formError}
            </div>
          )}

          {/* Visual Icon Category Picker */}
          <fieldset className="flex flex-col gap-2">
            <legend className="font-label text-label-md text-light-on-surface mb-1">
              {t('catLegend')}
            </legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {categories.map((cat) => (
                <label key={cat.key} className="cursor-pointer">
                  <input
                    type="radio"
                    name="category"
                    value={cat.key}
                    checked={categoryKey === cat.key}
                    onChange={() => setCategoryKey(cat.key)}
                    className="sr-only peer"
                  />
                  <span className="flex flex-col items-center text-center gap-1.5 p-3 rounded border border-light-outline-variant bg-light-surface-container-low peer-checked:border-light-primary peer-checked:bg-light-secondary-container peer-checked:text-navy transition-colors">
                    <span
                      className={`material-symbols-outlined text-headline-md ${cat.iconColor}`}
                      aria-hidden="true"
                    >
                      {cat.icon}
                    </span>
                    <span className="font-label text-label-sm">{cat.label}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {/* Waste Type / Stream Selection (6 official municipal types) */}
          <fieldset className="flex flex-col gap-2">
            <legend className="font-label text-label-md text-light-on-surface mb-1">
              2. {t('wasteTypeLabel')} *
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {WASTE_TYPE_OPTIONS.map((wt) => (
                <label key={wt.value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="wasteType"
                    value={wt.value}
                    checked={wasteType === wt.value}
                    onChange={() => setWasteType(wt.value)}
                    className="sr-only peer"
                  />
                  <div className="p-2.5 rounded border border-light-outline-variant bg-light-surface-container-low peer-checked:border-light-primary peer-checked:bg-light-secondary-container/70 transition-colors h-full flex flex-col justify-between gap-1">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-label text-label-sm text-navy flex items-center gap-1">
                        {wt.value === 'HOSPITAL' && (
                          <span
                            className="material-symbols-outlined text-light-error text-[14px]"
                            aria-hidden="true"
                          >
                            medical_services
                          </span>
                        )}
                        <span>{t(`wt_${wt.value}`)}</span>
                      </span>
                      <span className="text-[11px] text-light-on-surface-variant leading-tight">
                        {t(`wt_${wt.value}_desc`)}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-light-primary">
                      {t(`wt_${wt.value}_freq`)}
                    </span>
                  </div>
                </label>
              ))}
            </div>
            {wasteType === 'HOSPITAL' && (
              <div
                className="rounded bg-light-error-container border border-light-error/30 p-2.5 text-body-sm text-light-on-error-container flex items-start gap-2"
                role="note"
              >
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  warning
                </span>
                <span>{t('hospitalNote')}</span>
              </div>
            )}
          </fieldset>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              {t('descriptionLabel')}
            </span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              placeholder={t('descPlaceholder')}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          {/* Location Details */}
          <fieldset className="rounded bg-light-surface-container-low border border-light-outline-variant p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <legend className="font-label text-label-md text-navy px-1">
                {t('locationDetailsLegend')}
              </legend>
              <button
                type="button"
                onClick={lockLiveGps}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-primary/30 text-light-primary font-label text-[11px] hover:bg-light-secondary-container/40"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  my_location
                </span>
                <span>{t('detectGpsBtn')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">
                  {t('wardRequired')}
                </span>
                <select
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 text-body-md text-light-on-surface"
                >
                  {wards.map((w) => {
                    const label = `${w.code} — ${w.name}`;
                    return (
                      <option key={w.id} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">
                  {t('areaRequired')}
                </span>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 text-body-md text-light-on-surface"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">
                  {t('latOptional')}
                </span>
                <input
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-mono text-mono-sm text-light-on-surface tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">
                  {t('lngOptional')}
                </span>
                <input
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-mono text-mono-sm text-light-on-surface tabular-nums"
                />
              </label>
            </div>
            <p className="text-body-sm text-light-on-surface-variant">{t('coordsHelp')}</p>
          </fieldset>
        </div>

        {/* Strict Geotag Camera Capture & EXIF Verified Photo Panel */}
        <div
          ref={cameraPanelRef}
          className="lg:col-span-5 rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 shadow-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-label text-label-md text-light-on-surface">
                {t('photoLabel')}
              </span>
              <p className="text-[11px] text-light-on-surface-variant mt-0.5">
                {t('antiFakePhotoNotice')}
              </p>
            </div>
          </div>

          {showExifError && (
            <div
              className="rounded bg-light-error-container border border-light-error/30 p-3 flex items-start gap-2"
              role="alert"
            >
              <span
                className="material-symbols-outlined text-light-on-error-container text-title-md shrink-0"
                aria-hidden="true"
              >
                location_off
              </span>
              <p className="text-body-sm text-light-on-error-container">{showExifError}</p>
            </div>
          )}

          {/* Camera-capture file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Live Geotag Camera Viewfinder */}
          {cameraOpen && (
            <div className="rounded border border-light-primary bg-navy text-on-navy p-3 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-title-sm text-success-container" aria-hidden="true">
                    photo_camera
                  </span>
                  <span>{t('liveGeotagCamHeading')}</span>
                </span>
                <span className="font-mono text-[10px] text-on-navy-container tabular-nums">
                  {gpsStatus === 'locking'
                    ? t('lockingGpsLabel')
                    : `${latitude}° N, ${longitude}° E`}
                </span>
              </div>

              <div className="relative rounded overflow-hidden bg-navy-container h-52 flex items-center justify-center border border-on-navy/20">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-2 left-2 right-2 rounded bg-navy/80 px-2.5 py-1 text-[10px] font-mono text-success-container flex items-center justify-between">
                  <span>
                    GPS: {latitude}° N, {longitude}° E
                  </span>
                  <span>{ward.split(' — ')[0]}</span>
                </div>
              </div>

              {cameraError && (
                <p className="text-body-sm text-warning-container bg-navy-container rounded px-2.5 py-2">
                  {cameraError}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCaptureCameraFrame}
                  disabled={Boolean(cameraError)}
                  className="flex-1 py-2 px-3 rounded bg-success text-on-success font-label text-label-sm disabled:opacity-50"
                >
                  {t('snapGeotagPhotoBtn')}
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="py-2 px-3 rounded border border-on-navy/30 text-on-navy font-label text-label-sm"
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          )}

          {hasPhoto ? (
            <div className="rounded border border-success/40 bg-light-surface-container-low p-3 flex items-center gap-3">
              <ResilientImage
                src={photoUrl}
                fallbackSrc={STITCH_IMAGES.complaintOverflowBin.fallback}
                alt="Geotagged site waste photo"
                className="w-16 h-12 rounded-sm object-cover border border-light-outline-variant shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="font-label text-label-md text-light-on-surface truncate">
                  {photoName}
                </p>
                <p className="text-body-sm text-success flex items-center gap-1">
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    my_location
                  </span>
                  <span className="font-mono text-mono-sm tabular-nums truncate">
                    {latitude}° N, {longitude}° E · {t('gpsVerifiedTag')}
                  </span>
                </p>
                <p className="text-body-sm text-light-on-surface-variant tabular-nums">
                  {photoMeta}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHasPhoto(false);
                  setPhotoUrl('');
                }}
                aria-label="Remove photo"
                className="p-1.5 rounded text-light-outline hover:text-light-error"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  delete
                </span>
              </button>
            </div>
          ) : (
            <div className="rounded border border-dashed border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col items-center gap-3 text-center">
              <span className="material-symbols-outlined text-headline-md text-light-primary">
                add_a_photo
              </span>
              <p className="text-body-sm text-light-on-surface-variant">
                {t('cameraOnlyPrompt')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                <button
                  type="button"
                  onClick={() => void openLiveGeotagCamera()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                >
                  <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                    photo_camera
                  </span>
                  <span>{t('openGeotagCameraBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-navy font-label text-label-sm hover:bg-light-surface-container"
                >
                  <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                    upload
                  </span>
                  <span>{t('uploadExifPhotoBtn')}</span>
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmittingComplaint}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors disabled:opacity-60"
          >
            <span>{isSubmittingComplaint ? t('submittingLabel') || 'Submitting…' : t('submitComplaintBtn')}</span>
          </button>
        </div>
      </form>
    </MobilePortalShell>
  );
};
