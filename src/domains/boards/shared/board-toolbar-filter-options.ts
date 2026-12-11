import type { ActivityTypeTagOption } from '../../../shared/components/ActivityTypeTagSelector';
import type { StatusTagOption } from '../../../shared/components/StatusTagSelector';
import type { UserSelectorOption } from '../../../shared/components/UserSelector';

export type BoardToolbarFilterOptions = {
  users: UserSelectorOption[];
  types: ActivityTypeTagOption[];
  statuses: StatusTagOption[];
  workflowStatuses: WorkflowStatusRow[];
};

type ActivityTypeOptionsRow = {
  key: string;
  name: string;
  icon?: string | null;
  color?: string | null;
};

type WorkflowStatusRow = {
  id: string;
  key: string;
  name: string;
  category: string;
  color?: string | null;
};

/**
 * Board + workspace Activities toolbar filters are workspace-scoped (NG-604 Ph7):
 * - users: discoverable workspace members via search/options
 * - types: workspace Activity Type Scheme (`GET …/activity-type-options`)
 * - statuses: workspace Activity Flow Schema workflows (`GET …/workflow-statuses`)
 */
export async function fetchBoardToolbarFilterOptions(
  base: string,
  workspaceId: string,
  token: string | null,
): Promise<BoardToolbarFilterOptions> {
  const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

  const usersUrl = new URL(`${base}/api/search/options`, window.location.origin);
  usersUrl.searchParams.set('workspaceIds', workspaceId);

  const [usersRes, typesRes, statusesRes] = await Promise.all([
    fetch(usersUrl.toString(), { headers, credentials: 'include' }),
    fetch(`${base}/api/workspaces/${workspaceId}/activity-type-options`, { headers, credentials: 'include' }),
    fetch(`${base}/api/workspaces/${workspaceId}/workflow-statuses`, { headers, credentials: 'include' }),
  ]);

  let users: UserSelectorOption[] = [];
  if (usersRes.ok) {
    const data = (await usersRes.json()) as { users?: UserSelectorOption[] };
    users = Array.isArray(data.users) ? data.users : [];
  }

  let types: ActivityTypeTagOption[] = [];
  if (typesRes.ok) {
    const rows = (await typesRes.json()) as ActivityTypeOptionsRow[];
    if (Array.isArray(rows)) {
      types = rows.map((t) => ({
        key: t.key,
        name: t.name,
        icon: t.icon ?? null,
        color: t.color ?? null,
      }));
    }
  }

  let workflowStatuses: WorkflowStatusRow[] = [];
  if (statusesRes.ok) {
    const raw = await statusesRes.json();
    workflowStatuses = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as { statuses?: WorkflowStatusRow[] }).statuses)
        ? (raw as { statuses: WorkflowStatusRow[] }).statuses
        : [];
  }

  const statuses: StatusTagOption[] = workflowStatuses.map((s) => ({
    key: s.key,
    name: s.name,
    category: s.category,
    color: s.color ?? null,
  }));

  return { users, types, statuses, workflowStatuses };
}

/** Normalize workflow status rows for board column / DnD state (color null → undefined). */
export function workflowStatusesForBoardColumns(
  rows: BoardToolbarFilterOptions['workflowStatuses'],
): Array<{ id: string; key: string; name: string; category: string; color?: string }> {
  return rows.map((s) => ({
    id: s.id,
    key: s.key,
    name: s.name,
    category: s.category,
    color: s.color ?? undefined,
  }));
}
