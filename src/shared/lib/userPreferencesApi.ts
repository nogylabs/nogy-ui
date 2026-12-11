import { getRuntimeApiBase } from './runtime-api-base';
export type UserPreferencesGetResponse<TPreferences> = {
  preferences: TPreferences;
  updatedAt: string;
};

export type UserPreferencesError = Error & { status?: number };

function toError(message: string, status?: number): UserPreferencesError {
  const err = new Error(message) as UserPreferencesError;
  err.status = status;
  return err;
}

function getApiBase(): string {
  return getRuntimeApiBase();
}

export async function getMyPreferences<TPreferences>(): Promise<UserPreferencesGetResponse<TPreferences>> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/users/me/preferences`);
  if (!res.ok) throw toError(`Failed to load preferences (${res.status})`, res.status);
  return (await res.json()) as UserPreferencesGetResponse<TPreferences>;
}

export async function patchMyPreferences<TPreferences>(
  preferencesPatch: unknown,
): Promise<UserPreferencesGetResponse<TPreferences>> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/users/me/preferences`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preferences: preferencesPatch }),
  });
  if (!res.ok) throw toError(`Failed to save preferences (${res.status})`, res.status);
  return (await res.json()) as UserPreferencesGetResponse<TPreferences>;
}

