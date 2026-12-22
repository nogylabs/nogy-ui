import type { ScrumViewMode } from './scrum-types';
import { workspaceBoardPath } from '../../../../shared/lib/kanbanBoardViewerQuery';

export type ScrumTabSlug = 'backlog' | 'active-sprint' | 'metrics';

export function scrumTabSlugToViewMode(raw: string | null): ScrumViewMode | null {
  if (raw === 'backlog') return 'backlog';
  if (raw === 'active-sprint') return 'activeSprint';
  if (raw === 'metrics') return 'metrics';
  return null;
}

export function viewModeToTabSlug(mode: ScrumViewMode): ScrumTabSlug {
  if (mode === 'activeSprint') return 'active-sprint';
  return mode;
}

export function defaultScrumTabSlug(hasActiveSprint: boolean): ScrumTabSlug {
  return hasActiveSprint ? 'active-sprint' : 'backlog';
}

export function scrumBoardPath(workspaceId: string, boardId: string, tab: ScrumTabSlug, canonicalPath?: string): string {
  return `${workspaceBoardPath(workspaceId, boardId, false, canonicalPath)}?tab=${tab}`;
}

type BoardNav = {
  canonicalPath?: string;
  id: string;
  type: string;
  defaultAssigneeFilterCurrentUser?: boolean;
};

export function workspaceBoardNavPath(
  workspaceId: string,
  board: BoardNav,
  hasActiveScrumSprint?: boolean,
): string {
  if (board.type === 'SCRUM') {
    return scrumBoardPath(workspaceId, board.id, defaultScrumTabSlug(Boolean(hasActiveScrumSprint)), board.canonicalPath);
  }
  return workspaceBoardPath(
    workspaceId,
    board.id,
    board.type === 'KANBAN' && Boolean(board.defaultAssigneeFilterCurrentUser),
    board.canonicalPath,
  );
}
