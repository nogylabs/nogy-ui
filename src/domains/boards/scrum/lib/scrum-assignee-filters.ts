import type { UserSelectorOption } from '../../../../shared/components/UserSelector';
import type { ScrumTask } from './scrum-types';

/** Sentinel id for the unassigned filter chip (not a real user). */
export const UNASSIGNED_FILTER_ID = '__nogira_unassigned__';

export function withUnassignedFilterOption(options: UserSelectorOption[]): UserSelectorOption[] {
  return [
    ...options,
    {
      id: UNASSIGNED_FILTER_ID,
      email: '',
      fullName: 'Unassigned',
    },
  ];
}

export function workspaceRosterToFilterOptions(
  rows: Array<{
    userId: string;
    email: string;
    fullName?: string | null;
    avatarFileId?: string | null;
  }>,
): UserSelectorOption[] {
  return rows.map((m) => ({
    id: m.userId,
    email: m.email,
    fullName: m.fullName ?? undefined,
    avatarFileId: m.avatarFileId,
  }));
}

/** Assignees present on sprint-column tasks only (stable sort by display name). */
export function buildSprintAssigneeFilterOptions(
  tasks: ScrumTask[],
  pool: UserSelectorOption[],
): UserSelectorOption[] {
  const ids = new Set<string>();
  for (const task of tasks) {
    if (task.assigneeId) ids.add(task.assigneeId);
  }
  const out: UserSelectorOption[] = [];
  for (const id of ids) {
    const fromPool = pool.find((u) => u.id === id);
    if (fromPool) {
      out.push(fromPool);
      continue;
    }
    const task = tasks.find((t) => t.assigneeId === id);
    out.push({
      id,
      email: '',
      fullName: task?.assigneeName?.trim() || 'Assignee',
    });
  }
  return out.sort((a, b) =>
    (a.fullName?.trim() || a.email).localeCompare(b.fullName?.trim() || b.email, undefined, {
      sensitivity: 'base',
    }),
  );
}

export function filterTasksByAssigneeAvatars(list: ScrumTask[], selectedUserIds: Set<string>): ScrumTask[] {
  if (selectedUserIds.size === 0) return list;
  const showUnassigned = selectedUserIds.has(UNASSIGNED_FILTER_ID);
  const userIds = new Set([...selectedUserIds].filter((id) => id !== UNASSIGNED_FILTER_ID));

  return list.filter((task) => {
    if (!task.assigneeId) return showUnassigned;
    if (userIds.size === 0) return false;
    return userIds.has(task.assigneeId);
  });
}

export function isUnassignedFilterId(id: string): boolean {
  return id === UNASSIGNED_FILTER_ID;
}
