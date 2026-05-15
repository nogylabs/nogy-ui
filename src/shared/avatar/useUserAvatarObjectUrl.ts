import { useEffect, useState } from 'react';

const inflight = new Map<string, Promise<Blob | undefined>>();
const blobByKey = new Map<string, Blob>();

function cacheKey(userId: string, avatarFileId: string): string {
  return `${userId}:${avatarFileId}`;
}

async function fetchAvatarBlob(userId: string, avatarFileId: string): Promise<Blob | undefined> {
  const key = cacheKey(userId, avatarFileId);
  const existing = blobByKey.get(key);
  if (existing) return existing;

  let p = inflight.get(key);
  if (!p) {
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    p = fetch(`${base}/api/users/${encodeURIComponent(userId)}/avatar?v=${encodeURIComponent(avatarFileId)}`)
      .then((res) => (res.ok ? res.blob() : undefined))
      .then((blob) => {
        if (blob) blobByKey.set(key, blob);
        return blob;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return p;
}

/**
 * Fetches another user's avatar (Bearer via global fetch wrapper) and exposes a `blob:` URL.
 * Dedupes by `(userId, avatarFileId)` for the session.
 */
export function useUserAvatarObjectUrl(
  userId: string | undefined,
  avatarFileId: string | null | undefined,
): string | undefined {
  const [url, setUrl] = useState<string | undefined>();

  useEffect(() => {
    if (!userId || !avatarFileId) {
      setUrl(undefined);
      return;
    }

    let cancelled = false;
    let objectUrl: string | undefined;

    void (async () => {
      try {
        const blob = await fetchAvatarBlob(userId, avatarFileId);
        if (cancelled || !blob) {
          if (!cancelled) setUrl(undefined);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        setUrl(objectUrl);
      } catch {
        if (!cancelled) setUrl(undefined);
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [userId, avatarFileId]);

  return url;
}
