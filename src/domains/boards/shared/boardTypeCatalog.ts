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

export type BoardTypeKey = 'KANBAN' | 'SCRUM' | 'PI_PLANNING' | 'ROADMAP' | 'REPORT' | 'MOBA';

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
  { key: 'MOBA', name: 'MOBA', icon: Bot },
];

export function getBoardIconComponent(type: string): LucideIcon {
  const row = BOARD_TYPE_CATALOG.find((b) => b.key === type);
  return row?.icon ?? Layout;
}
