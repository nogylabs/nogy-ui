import { getToken } from '../../../shared/lib/auth';

export type MyWorkPriorityOptionRow = {
  id: string;
  key?: string;
  name: string;
  color?: string | null;
};

/** Workspace-effective priority scheme options for an activity's workspace (not global search/options). */
export async function fetchWorkspacePriorityOptions(
  workspaceId: string,
): Promise<MyWorkPriorityOptionRow[]> {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string;
  const token = getToken();
  const res = await fetch(`${base}/api/workspaces/${workspaceId}/priority-scheme`, {
    credentials: 'include',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { options?: MyWorkPriorityOptionRow[] };
  return Array.isArray(data.options) ? data.options : [];
}
