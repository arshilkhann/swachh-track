/**
 * ResilientImage — renders an image with two levels of fallback.
 *
 * If `src` looks like an evidence API URL (/api/v1/evidence/…/file),
 * it fetches the binary via Axios so the Authorization header is included
 * (the backend requires a Bearer token; a plain <img> tag gets a 401).
 *
 * All other URLs are rendered as a plain <img> with referrerPolicy="no-referrer".
 */

import React, { useEffect, useRef, useState } from 'react';
import api from '../api/client';

interface ResilientImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
}

function isEvidenceUrl(src: string): boolean {
  return src.includes('/evidence/') && src.includes('/file');
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  fallbackSrc,
  alt,
  className = '',
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [currentSrc, setCurrentSrc] = useState(src);
  const [failedAll, setFailedAll] = useState(false);
  const prevBlobUrl = useRef<string | null>(null);

  useEffect(() => {
    // Reset state whenever src changes
    setFailedAll(false);

    // Revoke the previous blob URL to avoid memory leaks
    if (prevBlobUrl.current) {
      URL.revokeObjectURL(prevBlobUrl.current);
      prevBlobUrl.current = null;
    }

    if (!src) {
      setBlobUrl(null);
      setCurrentSrc('');
      return;
    }

    if (isEvidenceUrl(src)) {
      setBlobUrl(null); // show nothing while loading
      let cancelled = false;

      // Extract the evidence path relative to baseURL
      // src may be "/api/v1/evidence/<id>/file" or a full URL
      const path = src.includes('/api/v1/')
        ? src.substring(src.indexOf('/api/v1/') + '/api/v1'.length)
        : src;

      api
        .get(path, { responseType: 'blob' })
        .then((response) => {
          if (cancelled) return;
          const url = URL.createObjectURL(response.data as Blob);
          prevBlobUrl.current = url;
          setBlobUrl(url);
          setFailedAll(false);
        })
        .catch(() => {
          if (!cancelled) setFailedAll(true);
        });

      return () => { cancelled = true; };
    } else {
      setBlobUrl(null);
      setCurrentSrc(src);
    }
  }, [src]);

  // Cleanup blob URL on unmount
  useEffect(() => {
    return () => {
      if (prevBlobUrl.current) {
        URL.revokeObjectURL(prevBlobUrl.current);
      }
    };
  }, []);

  if (failedAll || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-light-surface-container flex flex-col items-center justify-center gap-1 text-light-on-surface-variant p-4 text-center`}
      >
        <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
          image
        </span>
        <span className="text-body-sm">{alt}</span>
      </div>
    );
  }

  // Evidence URL: show blob or loading placeholder
  if (isEvidenceUrl(src)) {
    if (!blobUrl) {
      return (
        <div
          className={`${className} bg-light-surface-container flex items-center justify-center`}
          aria-label={`Loading ${alt}`}
        >
          <span className="material-symbols-outlined animate-pulse text-headline-sm text-light-on-surface-variant" aria-hidden="true">
            hourglass_top
          </span>
        </div>
      );
    }
    return (
      <img
        src={blobUrl}
        alt={alt}
        className={className}
        onError={() => setFailedAll(true)}
      />
    );
  }

  // Regular URL: plain <img> with fallback chain
  return (
    <img
      src={currentSrc || src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        if (fallbackSrc && currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        } else {
          setFailedAll(true);
        }
      }}
    />
  );
};
