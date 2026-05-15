import { getCurrentUser } from './auth';

export type ActivityPickerUser = {
  id: string;
  email: string;
  fullName?: string;
  avatarFileId?: string | null;
};

function isInstanceAdminRole(role: string | undefined): boolean {
  return role === 'ADMIN' || role === 'SYSTEM_ADMIN';
}

/**
 * Users shown in activity assignee / user pickers.
 * Instance admins use `/api/system/users`. Everyone else uses workspace `/members`
 * (readable for guests — avoids NG-092 403 from admin-only system users + global fetch redirect).
 */
export async function fetchActivityPickerUsers(
  base: string | undefined,
  workspaceId: string | null | undefined
): Promise<ActivityPickerUser[]> {
  if (!base) return [];
  const token = localStorage.getItem('token');
  if (!token) return [];

  const headers: HeadersInit = { Authorization: `Bearer ${token}` };
  const current = getCurrentUser();
  const role = current?.globalRole as string | undefined;

  if (isInstanceAdminRole(role)) {
    const res = await fetch(`${base}/api/system/users`, { headers, credentials: 'include' });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map(
      (u: { id: string; email: string; fullName?: string | null; avatarFileId?: string | null }) => ({
        id: u.id,
        email: u.email,
        ...(u.fullName != null ? { fullName: u.fullName } : {}),
        ...(u.avatarFileId != null && u.avatarFileId !== '' ? { avatarFileId: u.avatarFileId } : {}),
      }),
    );
  }

  if (!workspaceId) return [];

  const res = await fetch(`${base}/api/workspaces/${workspaceId}/members`, {
    headers,
    credentials: 'include',
  });
  if (!res.ok) return [];

  const j = (await res.json()) as {
    owner?: { userId: string; email: string; fullName?: string | null; avatarFileId?: string | null };
    managers?: Array<{ userId: string; email: string; fullName?: string | null; avatarFileId?: string | null }>;
    members?: Array<{ userId: string; email: string; fullName?: string | null; avatarFileId?: string | null }>;
    guests?: {
      named?: Array<{ userId: string; email: string; fullName?: string | null; avatarFileId?: string | null }>;
    };
  };

  const out: ActivityPickerUser[] = [];
  const seen = new Set<string>();
  const push = (row: { userId: string; email: string; fullName?: string | null; avatarFileId?: string | null } | undefined) => {
    if (!row?.userId || seen.has(row.userId)) return;
    seen.add(row.userId);
    const rowOut: ActivityPickerUser = { id: row.userId, email: row.email };
    if (row.fullName != null) rowOut.fullName = row.fullName;
    if (row.avatarFileId != null && row.avatarFileId !== '') rowOut.avatarFileId = row.avatarFileId;
    out.push(rowOut);
  };

  push(j.owner);
  for (const m of j.managers || []) push(m);
  for (const m of j.members || []) push(m);
  for (const m of j.guests?.named || []) push(m);

  return out;
}
