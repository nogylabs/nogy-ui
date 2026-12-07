import { useEffect, useState } from 'react';
import { fetchUserAvatarBlob } from './fetchUserAvatarBlob';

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
        const blob = await fetchUserAvatarBlob(userId, avatarFileId);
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
