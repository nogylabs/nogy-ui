import { getCurrentUser } from './auth';

export type ActivityPickerUser = {
  id: string;
  email: string;
  fullName?: string;
  avatarFileId?: string | null;
};

/**
 * Users shown in activity assignee / user pickers.
 * Workspace-scoped via `GET /api/workspaces/:id/members/assignable` (NG-722-P13).
 */
export async function fetchActivityPickerUsers(
  base: string | undefined,
  workspaceId: string | null | undefined,
): Promise<ActivityPickerUser[]> {
  if (!base || !workspaceId) return [];
  const token = localStorage.getItem('token');
  if (!token) return [];

  const headers: HeadersInit = { Authorization: `Bearer ${token}` };
  const res = await fetch(`${base}/api/workspaces/${workspaceId}/members/assignable`, {
    headers,
    credentials: 'include',
  });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    users?: Array<{
      id: string;
      email: string;
      fullName?: string | null;
      avatarFileId?: string | null;
    }>;
  };

  const rows = Array.isArray(data.users) ? data.users : [];
  return rows.map((u) => ({
    id: u.id,
    email: u.email,
    ...(u.fullName != null ? { fullName: u.fullName } : {}),
    ...(u.avatarFileId != null && u.avatarFileId !== '' ? { avatarFileId: u.avatarFileId } : {}),
  }));
}
