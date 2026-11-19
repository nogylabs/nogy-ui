export type EstimationRow = {
  level: number;
  activityTypes: string[];
  mode: 'MANUAL' | 'ROLLUP';
  effortMinutes: number | null;
  effortLabel: string;
  /** UI draft effort text (Xd Yh Zm) when Manual */
  effortDraft?: string;
};

export type EstimationDefaultsResponse = {
  success?: boolean;
  mode: 'DEFAULTS' | 'CUSTOM';
  schemeId: string | null;
  dailyHoursMinutes: number;
  rows: EstimationRow[];
  message?: string;
};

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

async function parse(res: Response) {
  return res.json().catch(() => ({}));
}

export async function fetchEstimationDefaults(workspaceId: string): Promise<EstimationDefaultsResponse> {
  const res = await fetch(`${apiBase()}/api/workspaces/${workspaceId}/estimation-defaults`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = (await parse(res)) as EstimationDefaultsResponse;
  if (!res.ok) throw new Error(data.message || 'Failed to load estimation defaults');
  return data;
}

export async function customizeEstimationDefaults(workspaceId: string): Promise<EstimationDefaultsResponse> {
  const res = await fetch(`${apiBase()}/api/workspaces/${workspaceId}/estimation-defaults/customize`, {
    method: 'POST',
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = (await parse(res)) as EstimationDefaultsResponse;
  if (!res.ok) throw new Error(data.message || 'Customize failed');
  return data;
}

export async function saveEstimationDefaults(
  workspaceId: string,
  rows: Array<{ level: number; mode: 'MANUAL' | 'ROLLUP'; effort?: string | null }>,
): Promise<EstimationDefaultsResponse> {
  const res = await fetch(`${apiBase()}/api/workspaces/${workspaceId}/estimation-defaults`, {
    method: 'PUT',
    headers: authHeaders(),
    credentials: 'include',
    body: JSON.stringify({ rows }),
  });
  const data = (await parse(res)) as EstimationDefaultsResponse;
  if (!res.ok) throw new Error(data.message || 'Save failed');
  return data;
}

export async function resetEstimationDefaults(workspaceId: string): Promise<EstimationDefaultsResponse> {
  const res = await fetch(`${apiBase()}/api/workspaces/${workspaceId}/estimation-defaults/reset-to-defaults`, {
    method: 'POST',
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = (await parse(res)) as EstimationDefaultsResponse;
  if (!res.ok) throw new Error(data.message || 'Reset failed');
  return data;
}
