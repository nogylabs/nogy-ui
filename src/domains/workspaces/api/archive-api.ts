import { getToken } from '../../../shared/lib/auth';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

const base = () => getRuntimeApiBase();

function headers(): HeadersInit {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export type ArchiveItemKind = 'activity' | 'wiki' | 'whiteboard';

export type ArchiveListItem = {
  kind: ArchiveItemKind;
  id: string;
  key: string;
  typeLabel: string;
  summary: string;
  archivedAt: string;
  archivedBy: { id: string; email: string | null; fullName: string | null } | null;
};

export type ArchiveCounts = {
  activities: number;
  wikiPages: number;
  whiteboards: number;
  total: number;
};

export type ArchiveListResponse = {
  items: ArchiveListItem[];
  total: number;
  limit: number;
  offset: number;
};

export type ArchiveTab = 'all' | 'activities' | 'wiki-pages' | 'whiteboards';

const tabPath: Record<ArchiveTab, string> = {
  all: 'items',
  activities: 'activities',
  'wiki-pages': 'wiki-pages',
  whiteboards: 'whiteboards',
};

export async function fetchArchiveList(
  workspaceId: string,
  tab: ArchiveTab,
  opts?: { q?: string; offset?: number; limit?: number },
): Promise<ArchiveListResponse> {
  const params = new URLSearchParams();
  if (opts?.q) params.set('q', opts.q);
  if (opts?.offset != null) params.set('offset', String(opts.offset));
  if (opts?.limit != null) params.set('limit', String(opts.limit));
  const qs = params.toString();
  const res = await fetch(
    `${base()}/api/workspaces/${workspaceId}/archive/${tabPath[tab]}${qs ? `?${qs}` : ''}`,
    { headers: headers(), credentials: 'include' },
  );
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Failed to load archive');
  return res.json();
}

export async function bulkRestoreArchiveItems(
  workspaceId: string,
  kind: Exclude<ArchiveItemKind, never>,
  ids: string[],
): Promise<{ restored: number; skipped: number }> {
  const segment =
    kind === 'activity' ? 'activities' : kind === 'wiki' ? 'wiki-pages' : 'whiteboards';
  const res = await fetch(`${base()}/api/workspaces/${workspaceId}/archive/${segment}/bulk/restore`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Restore failed');
  return res.json();
}

export async function bulkPurgeArchiveItems(
  workspaceId: string,
  kind: ArchiveItemKind,
  ids: string[],
): Promise<{ purged: number; skipped: number }> {
  const segment =
    kind === 'activity' ? 'activities' : kind === 'wiki' ? 'wiki-pages' : 'whiteboards';
  const res = await fetch(`${base()}/api/workspaces/${workspaceId}/archive/${segment}/bulk/purge`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Delete failed');
  return res.json();
}

export type ActivityArchiveImpact = {
  selectedCount: number;
  childActivities: number;
  totalActivities: number;
  inboundRelationships: number;
};

export async function fetchActivityArchiveImpact(
  ids: string[],
  workspaceId?: string,
): Promise<ActivityArchiveImpact> {
  const params = new URLSearchParams();
  params.set('ids', ids.join(','));
  if (workspaceId) params.set('workspaceId', workspaceId);
  const res = await fetch(`${base()}/api/activities/archive-impact?${params.toString()}`, {
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load archive impact');
  return res.json();
}

export async function archiveActivities(
  ids: string[],
  workspaceId?: string,
  options?: { includeChildren?: boolean },
): Promise<{ archived: number; skipped: number }> {
  const includeChildren = options?.includeChildren !== false;
  const res = await fetch(`${base()}/api/activities/bulk/archive`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify({
      ids,
      includeChildren,
      ...(workspaceId ? { workspaceId } : {}),
    }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Archive failed');
  return res.json();
}

export async function archiveActivity(
  id: string,
  options?: { includeChildren?: boolean },
): Promise<void> {
  const includeChildren = options?.includeChildren !== false;
  const res = await fetch(`${base()}/api/activities/${id}/archive`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify({ includeChildren }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Archive failed');
}
