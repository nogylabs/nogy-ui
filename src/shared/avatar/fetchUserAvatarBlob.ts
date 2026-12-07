/**
 * Credentialed avatar blob fetch shared by React hooks and Toast DOM widgets (NG-788-P2B-FIX).
 */
const inflight = new Map<string, Promise<Blob | undefined>>();
const blobByKey = new Map<string, Blob>();

function cacheKey(userId: string, avatarFileId: string): string {
  return `${userId}:${avatarFileId}`;
}

function apiBase(): string {
  return (
    (window as unknown as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_
      ?.REACT_APP_API_BASE_URL || ''
  );
}

export async function fetchUserAvatarBlob(
  userId: string,
  avatarFileId: string,
): Promise<Blob | undefined> {
  const key = cacheKey(userId, avatarFileId);
  const existing = blobByKey.get(key);
  if (existing) return existing;

  let p = inflight.get(key);
  if (!p) {
    const token = localStorage.getItem('token');
    p = fetch(
      `${apiBase()}/api/users/${encodeURIComponent(userId)}/avatar?v=${encodeURIComponent(avatarFileId)}`,
      {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      },
    )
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
