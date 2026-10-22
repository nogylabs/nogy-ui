export function getApiBase(): string {
  return (window as unknown as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_
    ?.REACT_APP_API_BASE_URL ?? '';
}

export function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export type ChallengeLiveDto = {
  challenge: {
    id: string;
    code: string;
    joinToken: string;
    name: string;
    workspaceId: string;
    workspaceName: string;
    status: string;
    currentPhase: string;
    currentPhaseStartedAt: string | null;
    currentPhaseEndsAt: string | null;
    missionIndex: number;
  };
  participantCount: number;
  participants: { id: string; userId: string; name: string; score: number; joinedAt: string }[];
  leaderboard: { rank: number; userId: string; name: string; score: number }[];
  recentScoreEvents: { id: string; name: string; action: string; points: number }[];
  stepImages?: { stepKey: string; hasFile: boolean }[];
  joinUrl: string;
};

export async function fetchAdminLive(challengeId: string): Promise<ChallengeLiveDto> {
  const res = await fetch(`${getApiBase()}/api/admin/challenges/${challengeId}/live`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to load live state');
  const data = await res.json();
  return data;
}

export async function fetchParticipantLive(challengeId: string): Promise<ChallengeLiveDto> {
  const res = await fetch(`${getApiBase()}/api/challenges/${challengeId}/live`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to load live state');
  return res.json();
}
