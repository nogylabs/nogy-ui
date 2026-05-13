import { useEffect, useState } from 'react';

/**
 * Fetches the authenticated user's avatar bytes (Bearer via global fetch wrapper)
 * and exposes a blob: URL for `<img src>`.
 */
export function useMeAvatarObjectUrl(avatarFileId: string | null | undefined): string | undefined {
  const [url, setUrl] = useState<string | undefined>();

  useEffect(() => {
    if (!avatarFileId) {
      setUrl(undefined);
      return;
    }

    let cancelled = false;
    let objectUrl: string | undefined;

    void (async () => {
      try {
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
        const res = await fetch(
          `${base}/api/auth/me/avatar?v=${encodeURIComponent(avatarFileId)}`,
        );
        if (!res.ok || cancelled) {
          if (!cancelled) setUrl(undefined);
          return;
        }
        const blob = await res.blob();
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch {
        if (!cancelled) setUrl(undefined);
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [avatarFileId]);

  return url;
}
