import { readablePath } from '../routing/readable-path';
/** Default Kanban board URL filters when board has assignee filter enabled (NG-115 Ph5). */
export const KANBAN_BOARD_ASSIGNEE_FILTER_QUERY = '?assigneeIds=currentUser';

export function workspaceBoardPath(
  workspaceId: string,
  boardId: string,
  defaultAssigneeFilterCurrentUser?: boolean,
  canonicalPath?: string,
): string {
  const base = readablePath(canonicalPath, `/workspaces/${workspaceId}/boards/${boardId}`);
  return defaultAssigneeFilterCurrentUser ? `${base}${KANBAN_BOARD_ASSIGNEE_FILTER_QUERY}` : base;
}
