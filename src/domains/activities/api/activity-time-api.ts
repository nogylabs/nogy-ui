function apiBase(): string {
  return (window as any)._env_?.REACT_APP_API_BASE_URL as string;
}

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export type TimeSummary = {
  activityId: string;
  totalSpentMinutes: number;
  directMinutes: number;
  childrenMinutes: number;
  estimateMode: 'MANUAL' | 'ROLLUP' | null;
  estimateMinutes: number | null;
  trackingMode: 'AUTOMATIC' | 'MANUAL_ONLY' | 'ROLLUP_ONLY';
  pendingMinutes: number;
  pendingSuggestions: Array<{ workDate: string; minutes: number }>;
  openSessionId: string | null;
  longRunning: boolean;
  aggregatesVersion: number;
  assigneeId: string | null;
  /** Working calendar day length used for d/h formatting (default 480). */
  dailyHoursMinutes?: number;
};

export type WorklogDto = {
  id: string;
  workDate: string;
  minutes: number;
  startMinute?: number | null;
  description: string | null;
  source: string;
  version: number;
  author: { id: string; fullName: string | null; email: string | null };
  createdAt: string;
};

export type MyTimeEntrySlice = {
  id: string;
  minutes: number;
  startMinute: number | null;
  version: number;
  description: string | null;
};

export type MyTimeActivityDay = {
  totalMinutes: number;
  entries: MyTimeEntrySlice[];
};

export type MyTimeActivityRow = {
  canonicalPath?: string;
  id: string;
  key: string;
  summary: string;
  workspaceId: string;
  workspaceName: string;
  workspaceKey: string;
  activityTypeColor: string | null;
  activityTypeIcon: string | null;
  activityTypeName: string | null;
  days: Record<string, MyTimeActivityDay>;
};

export type MyTimeWorkspaceOption = {
  id: string;
  name: string;
  key: string;
};

export type MyTimeResponse = {
  success: boolean;
  from: string;
  to: string;
  periodTotalMinutes: number;
  dayTotals: Record<string, number>;
  activities: MyTimeActivityRow[];
  workspaces: MyTimeWorkspaceOption[];
  dailyHoursMinutes: number;
  workingDays: number[];
};

async function parseJson(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || res.statusText || 'Request failed');
  return data;
}

export async function fetchMyTime(
  from: string,
  to: string,
  workspaceId?: string | null,
): Promise<MyTimeResponse> {
  const params = new URLSearchParams({ from, to });
  if (workspaceId) params.set('workspaceId', workspaceId);
  const res = await fetch(`${apiBase()}/api/activities/my-time?${params}`, {
    headers: authHeaders(),
  });
  const data = await parseJson(res);
  return data as MyTimeResponse;
}

export async function fetchTimeSummary(activityId: string): Promise<TimeSummary> {
  const res = await fetch(`${apiBase()}/api/activities/${activityId}/time-summary`, {
    headers: authHeaders(),
  });
  const data = await parseJson(res);
  return data.summary as TimeSummary;
}

export async function patchEstimate(
  activityId: string,
  body: { estimateMode?: 'MANUAL' | 'ROLLUP'; estimateMinutes?: number | null },
) {
  const res = await fetch(`${apiBase()}/api/activities/${activityId}/estimate`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

export async function patchTrackingMode(
  activityId: string,
  trackingMode: 'AUTOMATIC' | 'MANUAL_ONLY' | 'ROLLUP_ONLY',
) {
  const res = await fetch(`${apiBase()}/api/activities/${activityId}/tracking-mode`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ trackingMode }),
  });
  return parseJson(res);
}

export async function fetchWorklogs(activityId: string, limit: number, cursor?: string | null) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set('cursor', cursor);
  const res = await fetch(`${apiBase()}/api/activities/${activityId}/worklogs?${params}`, {
    headers: authHeaders(),
  });
  const data = await parseJson(res);
  return data as { items: WorklogDto[]; nextCursor: string | null; hasMore: boolean };
}

export async function createWorklogs(
  activityId: string,
  body: {
    authorUserId?: string;
    description?: string;
    days: Array<{ workDate: string; minutes: number; startMinute?: number | null }>;
  },
) {
  const res = await fetch(`${apiBase()}/api/activities/${activityId}/worklogs`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

export async function updateWorklog(
  activityId: string,
  entryId: string,
  body: {
    minutes?: number;
    description?: string | null;
    startMinute?: number | null;
    version: number;
  },
) {
  const res = await fetch(`${apiBase()}/api/activities/${activityId}/worklogs/${entryId}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

export async function deleteWorklog(activityId: string, entryId: string, version: number) {
  const res = await fetch(
    `${apiBase()}/api/activities/${activityId}/worklogs/${entryId}?version=${version}`,
    { method: 'DELETE', headers: authHeaders() },
  );
  return parseJson(res);
}

export async function confirmSessionTime(
  activityId: string,
  body: {
    authorUserId?: string;
    sessionId?: string | null;
    days: Array<{ workDate: string; minutes: number }>;
    keepSessionOpen?: boolean;
    checkpointThrough?: string;
  },
) {
  const res = await fetch(`${apiBase()}/api/activities/${activityId}/sessions/confirm`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson(res);
}
