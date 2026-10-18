export type OperationalStatusCategory = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';

export type StatusLabelColorKey = 'gray' | 'blue' | 'red' | 'purple' | 'green';

export type StatusCategoryMeta = {
  key: OperationalStatusCategory;
  label: string;
  color: StatusLabelColorKey;
  countsAsWip: boolean;
  terminal: boolean;
};

export const STATUS_CATEGORY_META: Record<OperationalStatusCategory, StatusCategoryMeta> = {
  TODO: { key: 'TODO', label: 'To Do', color: 'gray', countsAsWip: false, terminal: false },
  IN_PROGRESS: { key: 'IN_PROGRESS', label: 'In Progress', color: 'blue', countsAsWip: true, terminal: false },
  BLOCKED: { key: 'BLOCKED', label: 'Blocked', color: 'red', countsAsWip: true, terminal: false },
  WAITING: { key: 'WAITING', label: 'Waiting', color: 'purple', countsAsWip: false, terminal: false },
  DONE: { key: 'DONE', label: 'Done', color: 'green', countsAsWip: false, terminal: true },
};

export function normalizeStatusCategory(input: string | null | undefined): OperationalStatusCategory {
  const v = (input || '').toUpperCase();
  if (v === 'TODO') return 'TODO';
  if (v === 'IN_PROGRESS') return 'IN_PROGRESS';
  if (v === 'BLOCKED') return 'BLOCKED';
  if (v === 'WAITING') return 'WAITING';
  if (v === 'DONE') return 'DONE';
  // Back-compat for older/unknown values: default to IN_PROGRESS so we don't misrepresent as DONE.
  return 'IN_PROGRESS';
}

/** Mobile category chips and the activity-card status badge. 20% smaller than the original toolbar chips. */
export const MOBILE_STATUS_CHIP = {
  minHeight: 26,
  padding: '5px 8px',
  fontSize: 10,
  fontWeight: 700,
} as const;

export function statusColorStyles(color: StatusLabelColorKey): { background: string; text: string } {
  // Match NoGiraSample badge palette (bg-100, text-700, border-300 equivalents)
  if (color === 'gray') return { background: '#F3F4F6', text: '#374151' };
  if (color === 'blue') return { background: '#DBEAFE', text: '#1D4ED8' };
  if (color === 'green') return { background: '#DCFCE7', text: '#15803D' };
  if (color === 'red') return { background: '#FEE2E2', text: '#B91C1C' };
  return { background: '#F3E8FF', text: '#7E22CE' }; // purple
}

/** Solid bar / legend dot fills for Plan, Kanban-style bars, insights charts (NG-071) — one map, no per-surface hex duplication. */
export const STATUS_CATEGORY_BAR_FILL: Record<OperationalStatusCategory, string> = {
  TODO: '#667085',
  IN_PROGRESS: '#1570EF',
  BLOCKED: '#D92D20',
  WAITING: '#7C3AED',
  DONE: '#12B76A',
};

