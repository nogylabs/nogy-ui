import { authHeaders, getApiBase } from '../api/challenges.api';
import { setActiveChallengeSession } from '../components/ChallengePlayOverlay';
import { authenticatedHomePath } from '../../../shared/lib/viewportBreakpoints';

/** After enroll, same landing as auth home: desktop `/home`, mobile Search assigned to self. */
export function challengeEnrollLandingPath(): string {
  return authenticatedHomePath();
}

function apiBase(): string {
  return getApiBase();
}

export type ChallengeJoinResult =
  | { ok: true; challengeId: string }
  | { ok: false; error: string; status?: number };

/** Join an open challenge when the user already has a JWT in localStorage. */
export async function joinChallengeByGameToken(joinToken: string): Promise<ChallengeJoinResult> {
  const token = joinToken.trim().toUpperCase();
  if (!token) return { ok: false, error: 'Missing challenge code' };

  const res = await fetch(`${apiBase()}/api/challenges/join-by-token/${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      error: (data?.error as string) || 'Could not join challenge',
      status: res.status,
    };
  }
  if (!data.challengeId) {
    return { ok: false, error: 'Invalid join response' };
  }
  setActiveChallengeSession(data.challengeId);
  return { ok: true, challengeId: data.challengeId };
}

/** Sign in with email/password, then join challenge by game token. */
export async function loginAndJoinChallenge(
  email: string,
  password: string,
  joinToken: string,
): Promise<ChallengeJoinResult & { loginFailed?: boolean }> {
  const base = apiBase();
  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email: email.trim(), password }),
  });
  if (!loginRes.ok) {
    const data = await loginRes.json().catch(() => ({}));
    return {
      ok: false,
      loginFailed: true,
      error: (data?.message as string) || 'Login failed after registration',
      status: loginRes.status,
    };
  }
  const loginData = await loginRes.json();
  if (loginData.token) {
    localStorage.setItem('token', loginData.token);
  }
  if (loginData.user) {
    sessionStorage.setItem('currentUser', JSON.stringify(loginData.user));
  }
  return joinChallengeByGameToken(joinToken);
}

export function normalizeGameToken(raw: string | null): string | null {
  if (!raw) return null;
  const t = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return t.length > 0 ? t : null;
}

