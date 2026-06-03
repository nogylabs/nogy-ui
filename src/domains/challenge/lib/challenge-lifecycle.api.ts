import { authHeaders, getApiBase } from '../api/challenges.api';

export type ChallengeLifecycleResult =
  | { ok: true; challenge: { id: string; status: string; currentPhase: string } }
  | { ok: false; error: string };

export type FinishChallengeResult = ChallengeLifecycleResult;

export async function startWaitingForPlayers(challengeId: string): Promise<ChallengeLifecycleResult> {
  const res = await fetch(`${getApiBase()}/api/admin/challenges/${challengeId}/start-waiting`, {
    method: 'POST',
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: (data?.error as string) || 'Failed to open queue' };
  }
  if (!data.challenge) {
    return { ok: false, error: 'Invalid open queue response' };
  }
  return { ok: true, challenge: data.challenge };
}

export type DeleteChallengeResult = { ok: true } | { ok: false; error: string };

/** DELETE /api/admin/challenges/:id — **DRAFT** only (NG-700). */
export async function deleteChallenge(challengeId: string): Promise<DeleteChallengeResult> {
  const res = await fetch(`${getApiBase()}/api/admin/challenges/${challengeId}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: (data?.error as string) || 'Failed to delete challenge' };
  }
  return { ok: true };
}

export async function finishChallenge(challengeId: string): Promise<FinishChallengeResult> {
  const res = await fetch(`${getApiBase()}/api/admin/challenges/${challengeId}/finish`, {
    method: 'POST',
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: (data?.error as string) || 'Failed to finish challenge' };
  }
  if (!data.challenge) {
    return { ok: false, error: 'Invalid finish response' };
  }
  return { ok: true, challenge: data.challenge };
}
