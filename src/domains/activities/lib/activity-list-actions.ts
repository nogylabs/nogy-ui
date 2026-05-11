/** NG-095: selection-only CSV export (POST). */
export async function postSearchExportCsv(ids: string[]): Promise<void> {
  const token = localStorage.getItem('token');
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const response = await fetch(`${base}/api/search/export`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ids }),
  });
  if (!response.ok) throw new Error(`Export failed (${response.status})`);
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'search-export.csv';
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

/** NG-095 IMP-095-1: resolve each root + all DB descendants in the workspace. */
export async function postWorkspaceActivitySubtreeIds(workspaceId: string, rootIds: string[]): Promise<string[]> {
  const token = localStorage.getItem('token');
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const response = await fetch(`${base}/api/workspaces/${workspaceId}/activities/subtree-ids`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ids: rootIds }),
  });
  if (!response.ok) throw new Error(`Subtree ids failed (${response.status})`);
  const data = (await response.json()) as { ids?: string[] };
  return Array.isArray(data.ids) ? data.ids : [];
}

/** NG-095: selection-only CSV export for a single workspace (POST). */
export async function postWorkspaceActivitiesExportCsv(workspaceId: string, ids: string[]): Promise<void> {
  const token = localStorage.getItem('token');
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const response = await fetch(`${base}/api/workspaces/${workspaceId}/activities/export`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ids }),
  });
  if (!response.ok) throw new Error(`Export failed (${response.status})`);
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `activities-${workspaceId}.csv`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

type Activity = {
  id: string;
  [key: string]: any;
};

export async function reorderActivities(
  workspaceId: string,
  activities: Activity[],
  draggedId: string,
  targetId: string,
  mode: 'before' | 'after' | 'inside' = 'before',
): Promise<Activity[]> {
  const token = localStorage.getItem('token');
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;

  await fetch(`${base}/api/activities/reorder-tree`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      workspaceId,
      draggedId,
      targetId,
      mode,
    }),
  });

  return activities;
}
