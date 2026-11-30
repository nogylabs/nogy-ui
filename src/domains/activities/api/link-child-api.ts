function apiBase(): string {
  return ((window as any)._env_?.REACT_APP_API_BASE_URL as string) || '';
}

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export type LinkChildCandidate = {
  id: string;
  key: string;
  summary: string;
  updatedAt?: string;
  workspaceId: string;
  workspaceSlug?: string | null;
  workspaceName?: string | null;
  activityType?: {
    id?: string;
    key: string;
    name: string;
    icon?: string | null;
    color?: string | null;
  } | null;
  currentStatus?: {
    id: string;
    key: string;
    name: string;
    color?: string | null;
    category?: string | null;
  } | null;
  assignee?: { id: string; email?: string | null; fullName?: string | null } | null;
  priorityOption?: {
    id: string;
    key: string;
    name: string;
    color?: string | null;
    weight?: number | null;
  } | null;
};

export type LinkChildrenResult = {
  linked: Array<{
    id: string;
    key: string;
    summary: string;
    workspaceId: string;
    activityType?: LinkChildCandidate['activityType'];
    currentStatus?: {
      id: string;
      key: string;
      name: string;
      color?: string | null;
      category?: string | null;
    } | null;
    assignee?: { id: string; email?: string | null; fullName?: string | null } | null;
    priorityOption?: {
      id: string;
      key: string;
      name: string;
      color?: string | null;
      weight?: number | null;
    } | null;
  }>;
  failed: Array<{ id: string; error: string }>;
};

export async function fetchLinkChildCandidates(
  leafActivityId: string,
  opts?: { top?: number; q?: string }
): Promise<LinkChildCandidate[]> {
  const top = opts?.top ?? 5;
  const q = opts?.q ?? '';
  const url = `${apiBase()}/api/activities/${leafActivityId}/link-child-candidates?top=${top}&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { credentials: 'include', headers: authHeaders() });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string })?.error || 'Failed to load candidates');
  }
  return Array.isArray((data as { items?: unknown }).items)
    ? ((data as { items: LinkChildCandidate[] }).items)
    : [];
}

export async function postLinkChildren(
  leafActivityId: string,
  activityIds: string[]
): Promise<LinkChildrenResult> {
  const res = await fetch(`${apiBase()}/api/activities/${leafActivityId}/link-children`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
    body: JSON.stringify({ activityIds }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string })?.error || 'Failed to link children');
  }
  return {
    linked: Array.isArray((data as LinkChildrenResult).linked) ? (data as LinkChildrenResult).linked : [],
    failed: Array.isArray((data as LinkChildrenResult).failed) ? (data as LinkChildrenResult).failed : [],
  };
}
