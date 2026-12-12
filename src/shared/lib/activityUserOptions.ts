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
  permission?: 'CREATE_ACTIVITIES' | 'ASSIGNABLE_USER',
): Promise<ActivityPickerUser[]> {
  if (!workspaceId) return [];
  // Empty base = same-origin (single-host path routing).
  const origin = base ?? '';
  const token = localStorage.getItem('token');
  if (!token) return [];

  const headers: HeadersInit = { Authorization: `Bearer ${token}` };
  const query = permission ? `?permission=${encodeURIComponent(permission)}` : '';
  const res = await fetch(`${origin}/api/workspaces/${workspaceId}/members/assignable${query}`, {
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
