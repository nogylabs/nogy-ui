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

export function statusColorStyles(color: StatusLabelColorKey): { background: string; text: string } {
  // Match NoGiraSample badge palette (bg-100, text-700, border-300 equivalents)
  if (color === 'gray') return { background: '#F3F4F6', text: '#374151' };
  if (color === 'blue') return { background: '#DBEAFE', text: '#1D4ED8' };
  if (color === 'green') return { background: '#DCFCE7', text: '#15803D' };
  if (color === 'red') return { background: '#FEE2E2', text: '#B91C1C' };
  return { background: '#F3E8FF', text: '#7E22CE' }; // purple
}

