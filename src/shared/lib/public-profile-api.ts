export type PublicProfileDto = {
  id: string;
  fullName: string | null;
  avatarUrl: string | null;
  avatarFileId?: string | null;
};

function apiBase(): string {
  return (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || '';
}

export async function fetchPublicProfile(userId: string, signal?: AbortSignal): Promise<PublicProfileDto> {
  const res = await fetch(`${apiBase()}/api/users/${encodeURIComponent(userId)}/public-profile`, {
    credentials: 'include',
    signal,
  });
  if (res.status === 404) {
    throw new Error('Profile not found');
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || 'Failed to load profile');
  }
  return (await res.json()) as PublicProfileDto;
}
