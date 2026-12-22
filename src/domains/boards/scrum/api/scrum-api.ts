import { getToken } from '../../../../shared/lib/auth';
import { getRuntimeApiBase } from '../../../../shared/lib/runtime-api-base';

function apiBase() {
  return getRuntimeApiBase();
}

function authHeaders(): HeadersInit {
  const token = getToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || body.message || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export type ApiSprintStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED';

export type ApiSprint = {
  id: string;
  boardId: string;
  name: string;
  goal: string | null;
  status: ApiSprintStatus;
  startDate: string | null;
  endDate: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ScrumActivityDto = {
  canonicalPath?: string;
  id: string;
  key: string;
  summary: string;
  rank: string | null;
  storyPoints: number;
  activityType: { id: string; key: string; name: string; icon?: string | null; color?: string | null };
  currentStatus: { id: string; key: string; name: string; color?: string | null; category: string };
  reporter: { id: string; email: string; fullName?: string | null };
  assignee?: { id: string; email: string; fullName?: string | null } | null;
  membership?: {
    committedAtStart: boolean;
    addedAfterStart: boolean;
    storyPointsSnapshot: number | null;
  } | null;
  /** Present when listed with `scope=historical` (metrics expand). */
  doneInSprint?: boolean;
  completedAt?: string | null;
};

export async function fetchBoardSprints(boardId: string): Promise<ApiSprint[]> {
  const res = await fetch(`${apiBase()}/api/boards/${boardId}/sprints`, { headers: authHeaders() });
  return parseJson(res);
}

export async function createBoardSprint(
  boardId: string,
  body: { name: string; goal?: string; startDate?: string; endDate?: string },
): Promise<ApiSprint> {
  const res = await fetch(`${apiBase()}/api/boards/${boardId}/sprints`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

export type ScrumActivityPage = {
  items: ScrumActivityDto[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
};

export type ScrumListQueryParams = {
  limit?: number;
  offset?: number;
  assigneeIds?: string[];
  search?: string;
  signal?: AbortSignal;
};

function buildListQueryString(params?: ScrumListQueryParams): string {
  const sp = new URLSearchParams();
  if (params?.limit != null) sp.set('limit', String(params.limit));
  if (params?.offset != null) sp.set('offset', String(params.offset));
  if (params?.search?.trim()) sp.set('search', params.search.trim());
  if (params?.assigneeIds?.length) sp.set('assigneeIds', params.assigneeIds.join(','));
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchBacklogActivitiesPage(
  boardId: string,
  params?: ScrumListQueryParams,
): Promise<ScrumActivityPage> {
  const res = await fetch(
    `${apiBase()}/api/boards/${boardId}/backlog-activities${buildListQueryString(params)}`,
    { headers: authHeaders(), signal: params?.signal },
  );
  return parseJson(res);
}

export async function fetchSprintActivitiesPage(
  sprintId: string,
  params?: ScrumListQueryParams,
): Promise<ScrumActivityPage> {
  const res = await fetch(
    `${apiBase()}/api/sprints/${sprintId}/activities${buildListQueryString(params)}`,
    { headers: authHeaders(), signal: params?.signal },
  );
  return parseJson(res);
}

/** First page only — prefer `fetchBacklogActivitiesPage` for backlog UI. */
export async function fetchBacklogActivities(boardId: string): Promise<ScrumActivityDto[]> {
  const page = await fetchBacklogActivitiesPage(boardId, { limit: 50, offset: 0 });
  return page.items ?? [];
}

/** Full sprint list when no pagination query (metrics / legacy). */
export async function fetchSprintActivities(sprintId: string): Promise<ScrumActivityDto[]> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/activities`, { headers: authHeaders() });
  const data = await parseJson<ScrumActivityPage>(res);
  return data.items ?? [];
}

/** Full sprint scope for COMPLETED sprints (includes removed-at-close memberships). */
export async function fetchSprintActivitiesHistorical(sprintId: string): Promise<ScrumActivityDto[]> {
  const res = await fetch(
    `${apiBase()}/api/sprints/${sprintId}/activities?scope=historical`,
    { headers: authHeaders() },
  );
  const data = await parseJson<{ items: ScrumActivityDto[] }>(res);
  return data.items ?? [];
}

export async function startSprintApi(
  sprintId: string,
  body: { startDate?: string; endDate?: string },
): Promise<ApiSprint> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/start`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

/** Delete a PLANNED sprint (NG-760). */
export async function deleteSprintApi(sprintId: string): Promise<void> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  await parseJson(res);
}

export async function addActivitiesToSprint(sprintId: string, activityIds: string[]): Promise<ScrumActivityDto[]> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/activities`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ activityIds }),
  });
  const data = await parseJson<{ items: ScrumActivityDto[] }>(res);
  return data.items ?? [];
}

export async function removeActivitiesFromSprint(sprintId: string, activityIds: string[]): Promise<void> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/activities/remove-bulk`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ activityIds }),
  });
  await parseJson(res);
}

export type WorkspaceMemberRow = {
  userId: string;
  email: string;
  fullName?: string | null;
  avatarFileId?: string | null;
  role?: string;
};

export async function fetchStoryPointsFieldId(workspaceId: string): Promise<string | null> {
  const res = await fetch(`${apiBase()}/api/workspaces/${workspaceId}/field-scheme`, {
    headers: authHeaders(),
  });
  const data = await parseJson<{ fields?: Array<{ id: string; key: string }> }>(res);
  const field = (data.fields ?? []).find((f) => f.key === 'STORY_POINTS');
  return field?.id ?? null;
}

export async function patchActivity(
  activityId: string,
  body: Record<string, unknown>,
): Promise<void> {
  const res = await fetch(`${apiBase()}/api/activities/${activityId}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  await parseJson(res);
}

export async function fetchWorkspaceSlug(workspaceId: string): Promise<string> {
  const res = await fetch(`${apiBase()}/api/workspaces/${workspaceId}`, { headers: authHeaders() });
  const data = await parseJson<{ slug?: string }>(res);
  return data.slug ?? '';
}

export type RolloverTarget = 'BACKLOG' | 'NEXT_SPRINT';

export type CommittedPerformanceBucketsDto = {
  committedTasks: number;
  creepTasks: number;
  committedCompleted: number;
  committedNotCompleted: number;
  creepCompleted: number;
  creepNotCompleted: number;
  committedCompletedPct: number;
  committedNotCompletedPct: number;
  creepCompletedPct: number;
  creepNotCompletedPct: number;
  total: number;
};

export type SprintMetricsOverviewDto = {
  avgVelocity: number;
  overallCompletionPct: number;
  overallCompletionPointsPct: number;
  totalSprints: number;
  completedSprints: number;
  teamSize: number;
};

export type SprintMetricsDto = {
  sprintId: string;
  name: string;
  status: string;
  goal: string | null;
  durationWeeks: number;
  velocityPoints: number;
  totalScopePoints: number;
  completionRate: number;
  completionRatePoints: number;
  teamSize: number;
  totalTaskCount: number;
  totalStoryPoints: number;
  completedStoryPoints: number;
  velocityPct: number;
  taskCompletionPct: number;
  performanceByType: Array<{
    type: string;
    label: string;
    completed: number;
    total: number;
    completedPoints: number;
    totalPoints: number;
    points: number;
    rate: number;
    ratePoints: number;
  }>;
  committedPerformance: {
    activities: CommittedPerformanceBucketsDto;
    storyPoints: CommittedPerformanceBucketsDto;
  };
};

export async function fetchSprintMetricsOverview(boardId: string): Promise<SprintMetricsOverviewDto> {
  const res = await fetch(`${apiBase()}/api/boards/${boardId}/sprint-metrics/overview`, {
    headers: authHeaders(),
  });
  return parseJson(res);
}

export async function fetchSprintMetrics(sprintId: string): Promise<SprintMetricsDto> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/metrics`, { headers: authHeaders() });
  return parseJson(res);
}

export async function completeSprintApi(
  sprintId: string,
  body: { rolloverTarget: RolloverTarget },
  withReview = false,
): Promise<{ sprint: ApiSprint; rolloverTarget: RolloverTarget; targetPlannedSprintId: string | null }> {
  const path = withReview ? 'complete-with-review' : 'complete';
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/${path}`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

export type ApiRetroCard = {
  id: string;
  sprintId: string;
  columnKey: string;
  content: string;
  isAnonymous: boolean;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
};

export async function fetchRetroCards(sprintId: string): Promise<ApiRetroCard[]> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/retro/cards`, { headers: authHeaders() });
  const data = await parseJson<{ items: ApiRetroCard[] }>(res);
  return data.items ?? [];
}

export async function createRetroCardApi(
  sprintId: string,
  body: { columnKey: string; content: string; isAnonymous?: boolean },
): Promise<ApiRetroCard> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/retro/cards`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

export async function updateRetroCardApi(
  sprintId: string,
  cardId: string,
  body: { columnKey?: string; content?: string; isAnonymous?: boolean },
): Promise<ApiRetroCard> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/retro/cards/${cardId}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

export async function deleteRetroCardApi(sprintId: string, cardId: string): Promise<void> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/retro/cards/${cardId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  await parseJson(res);
}

export async function moveActivityToDone(
  activityId: string,
  statusId: string,
  meta?: { activityKey?: string; activityName?: string; category?: string },
): Promise<void> {
  const { withDoneTimeGate } = await import('../../../activities/lib/done-time-confirm-bus');
  const committed = await withDoneTimeGate({
    activityId,
    activityKey: meta?.activityKey,
    activityName: meta?.activityName,
    category: meta?.category || 'DONE',
    apply: async () => {
      const res = await fetch(`${apiBase()}/api/activities/${activityId}/move-to-status`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ statusId }),
      });
      await parseJson(res);
    },
  });
  if (!committed) throw new Error('Status change cancelled');
}

export async function fetchValidTransitions(activityId: string): Promise<
  Array<{ id: string; key: string; name: string; category: string }>
> {
  const res = await fetch(`${apiBase()}/api/activities/${activityId}/valid-transitions`, {
    headers: authHeaders(),
  });
  const data = await parseJson<{
    validStatuses?: Array<{ id: string; key: string; name: string; category: string }>;
    statuses?: Array<{ id: string; key: string; name: string; category: string }>;
  }>(res);
  return data.validStatuses ?? data.statuses ?? [];
}

type WorkspaceMembersApiRow = {
  userId: string;
  email: string;
  fullName?: string | null;
  avatarFileId?: string | null;
  role?: string;
};

function mapWorkspaceMemberRow(m: WorkspaceMembersApiRow, role: string): WorkspaceMemberRow {
  return {
    userId: m.userId,
    email: m.email,
    fullName: m.fullName,
    avatarFileId: m.avatarFileId,
    role,
  };
}

/** Owner, managers, and members (excludes guests) — for backlog filters and team roster. */
export async function fetchWorkspaceMembers(workspaceId: string): Promise<WorkspaceMemberRow[]> {
  const res = await fetch(`${apiBase()}/api/workspaces/${workspaceId}/members`, { headers: authHeaders() });
  const data = await parseJson<{
    owner?: WorkspaceMembersApiRow;
    managers?: WorkspaceMembersApiRow[];
    members?: WorkspaceMembersApiRow[];
  }>(res);
  const rows: WorkspaceMemberRow[] = [];
  if (data.owner?.userId) {
    rows.push(mapWorkspaceMemberRow(data.owner, 'OWNER'));
  }
  for (const m of data.managers ?? []) {
    rows.push(mapWorkspaceMemberRow(m, 'MANAGER'));
  }
  for (const m of data.members ?? []) {
    rows.push(mapWorkspaceMemberRow(m, 'MEMBER'));
  }
  return rows;
}
