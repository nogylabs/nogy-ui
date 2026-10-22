import { useEffect, useState, type CSSProperties } from 'react';
import { authHeaders, getApiBase } from '../api/challenges.api';

type Props = {
  challengeId: string;
  stepKey: string;
  hasFile: boolean;
  fallbackSrc: string;
  previewSrc?: string | null;
  alt?: string;
  style?: CSSProperties;
  refreshKey?: number;
};

export default function ChallengeStepImage({
  challengeId,
  stepKey,
  hasFile,
  fallbackSrc,
  previewSrc = null,
  alt = '',
  style,
  refreshKey = 0,
}: Props) {
  const [src, setSrc] = useState(previewSrc || fallbackSrc);

  useEffect(() => {
    if (previewSrc) {
      setSrc(previewSrc);
      return;
    }
    if (!hasFile) {
      setSrc(fallbackSrc);
      return;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    const token = localStorage.getItem('token');
    fetch(`${getApiBase()}/api/challenges/${challengeId}/steps/${stepKey}/image`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (cancelled || !blob) {
          if (!cancelled && !blob) setSrc(fallbackSrc);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setSrc(fallbackSrc);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [challengeId, stepKey, hasFile, fallbackSrc, previewSrc, refreshKey]);

  return <img src={src} alt={alt} style={style} />;
}

export function authBearerHeaders(): HeadersInit {
  const headers = authHeaders() as Record<string, string>;
  const { 'Content-Type': _contentType, ...rest } = headers;
  return rest;
}
