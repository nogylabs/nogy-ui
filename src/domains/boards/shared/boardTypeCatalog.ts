import type { LucideIcon } from 'lucide-react';
import {
  Bot,
  ChartNoAxesCombined,
  FolderKanban,
  GanttChart,
  Kanban,
  Layout,
  Repeat2,
} from 'lucide-react';

export type BoardTypeKey = 'KANBAN' | 'SCRUM' | 'PI_PLANNING' | 'ROADMAP' | 'REPORT' | 'MOBA' | 'QUEUE';

export type BoardTypeCatalogEntry = {
  key: BoardTypeKey;
  name: string;
  icon: LucideIcon;
};

/** Single source for create-board grid, sidebar icons, HomeBoards, Favorites (NG-085). */
export const BOARD_TYPE_CATALOG: BoardTypeCatalogEntry[] = [
  { key: 'KANBAN', name: 'Kanban', icon: Kanban },
  { key: 'SCRUM', name: 'Scrum', icon: Repeat2 },
  { key: 'PI_PLANNING', name: 'PI Planning', icon: FolderKanban },
  { key: 'ROADMAP', name: 'Roadmap', icon: GanttChart },
  { key: 'REPORT', name: 'Report', icon: ChartNoAxesCombined },
  { key: 'QUEUE', name: 'Queue', icon: FolderKanban },
  { key: 'MOBA', name: 'MOBA', icon: Bot },
];

export function getBoardIconComponent(type: string): LucideIcon {
  const row = BOARD_TYPE_CATALOG.find((b) => b.key === type);
  return row?.icon ?? Layout;
}

/** NG-606 — MVP1 board create policy per workspace type. */
export function allowedBoardTypesForWorkspace(workspaceType: string | undefined): BoardTypeKey[] {
  const t = (workspaceType || '').toUpperCase();
  if (t === 'PORTFOLIO') return ['KANBAN'];
  if (t === 'DEVELOPMENT' || t === 'CUSTOM') return ['KANBAN', 'SCRUM'];
  return BOARD_TYPE_CATALOG.filter(b=>b.key!=='QUEUE' || t==='SERVICE_DESK').map((b) => b.key);
}

export function isBoardTypeAllowedForWorkspace(
  workspaceType: string | undefined,
  boardType: BoardTypeKey
): boolean {
  return allowedBoardTypesForWorkspace(workspaceType).includes(boardType);
}
