export type ActivityMentionCardSnapshot = {
  activityTypeIcon?: string;
  activityTypeColor?: string;
  statusName?: string;
  statusCategory?: string;
  statusColor?: string;
  key?: string;
  title?: string;
};

const snapshotCache = new Map<string, Promise<ActivityMentionCardSnapshot>>();

function apiBase(): string {
  return (window as unknown as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_
    ?.REACT_APP_API_BASE_URL as string;
}

async function loadActivityMentionCardSnapshot(activityId: string): Promise<ActivityMentionCardSnapshot> {
  const token = localStorage.getItem('token');
  const res = await fetch(`${apiBase()}/api/activities/${encodeURIComponent(activityId)}`, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    throw new Error(`Activity card fetch failed (${res.status})`);
  }
  const data = (await res.json()) as {
    key?: string;
    summary?: string;
    activityType?: { icon?: string | null; color?: string | null };
    currentStatus?: { name?: string; category?: string; color?: string | null };
  };
  return {
    key: data.key,
    title: data.summary,
    activityTypeIcon: data.activityType?.icon ?? undefined,
    activityTypeColor: data.activityType?.color ?? undefined,
    statusName: data.currentStatus?.name,
    statusCategory: data.currentStatus?.category,
    statusColor: data.currentStatus?.color ?? undefined,
  };
}

/** Live enrich token-only mentions (icon + status) for wiki view cards. */
export function fetchActivityMentionCardSnapshot(activityId: string): Promise<ActivityMentionCardSnapshot> {
  const cached = snapshotCache.get(activityId);
  if (cached) return cached;
  const pending = loadActivityMentionCardSnapshot(activityId).catch((err) => {
    snapshotCache.delete(activityId);
    throw err;
  });
  snapshotCache.set(activityId, pending);
  return pending;
}
