import { getToken } from '../../../../shared/lib/auth';

function apiBase() {
  return (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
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

export async function fetchBacklogActivities(boardId: string): Promise<ScrumActivityDto[]> {
  const res = await fetch(`${apiBase()}/api/boards/${boardId}/backlog-activities`, { headers: authHeaders() });
  const data = await parseJson<{ items: ScrumActivityDto[] }>(res);
  return data.items ?? [];
}

export async function fetchSprintActivities(sprintId: string): Promise<ScrumActivityDto[]> {
  const res = await fetch(`${apiBase()}/api/sprints/${sprintId}/activities`, { headers: authHeaders() });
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

export async function fetchWorkspaceMembers(workspaceId: string): Promise<WorkspaceMemberRow[]> {
  const res = await fetch(`${apiBase()}/api/workspaces/${workspaceId}/members`, { headers: authHeaders() });
  const data = await parseJson<{
    members?: Array<{ userId: string; email: string; fullName?: string | null; avatarFileId?: string | null; role?: string }>;
  }>(res);
  return (data.members ?? []).map((m) => ({
    userId: m.userId,
    email: m.email,
    fullName: m.fullName,
    avatarFileId: m.avatarFileId,
    role: m.role,
  }));
}
