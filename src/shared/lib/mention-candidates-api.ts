export type MentionCandidateKind = 'USER' | 'ACTIVITY';

export type MentionSourceKind = 'ACTIVITY' | 'ACTIVITY_COMMENT' | 'WIKI_PAGE';

export type MentionCandidateDto = {
  id: string;
  kind: MentionCandidateKind;
  label: string;
  secondary?: string | null;
  avatarUrl?: string | null;
  avatarFileId?: string | null;
  email?: string | null;
  activityKey?: string | null;
  workspaceId?: string | null;
};

function apiBase(): string {
  return (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || '';
}

export async function fetchMentionCandidates(params: {
  sourceKind: MentionSourceKind;
  sourceId: string;
  kind: MentionCandidateKind;
  q?: string;
  limit?: number;
  signal?: AbortSignal;
}): Promise<MentionCandidateDto[]> {
  const qs = new URLSearchParams({
    sourceKind: params.sourceKind,
    sourceId: params.sourceId,
    kind: params.kind,
  });
  if (params.q) qs.set('q', params.q);
  if (params.limit != null) qs.set('limit', String(params.limit));

  const res = await fetch(`${apiBase()}/api/mentions/candidates?${qs.toString()}`, {
    credentials: 'include',
    signal: params.signal,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || 'Failed to load mention candidates');
  }
  const data = (await res.json()) as { items?: MentionCandidateDto[] };
  return Array.isArray(data.items) ? data.items : [];
}
