import { toDateInputValue } from './activity-rail-fields';

/** Columns always offered in Configure Columns (both Search and workspace Activities). */
export const STANDARD_ACTIVITY_TABLE_COLUMNS = [
  'Type',
  'Key',
  'Summary',
  'Reporter',
  'Assignee',
  'Status',
  'Priority',
  'Updated',
  'Last activity',
] as const;

/** NG-602 Ph4 — optional native activity columns. */
export const OPTIONAL_ACTIVITY_TABLE_COLUMNS = [
  'Due date',
  'Start Date',
  'Completed',
  'Labels',
] as const;

export type ActivityTableColumnName =
  | (typeof STANDARD_ACTIVITY_TABLE_COLUMNS)[number]
  | (typeof OPTIONAL_ACTIVITY_TABLE_COLUMNS)[number]
  | 'Workspace';

export type ActivityOptionalColumnFields = {
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  tags?: unknown;
  priorityOption?: { id: string; name: string; color?: string | null; key?: string } | null;
};

export function normalizeActivityLabels(tags: unknown): string[] {
  if (Array.isArray(tags)) return tags.map(String).filter(Boolean);
  if (typeof tags === 'string' && tags.trim()) {
    return tags.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export function formatPlanningDateDisplay(value: string | null | undefined): string {
  const ymd = toDateInputValue(value ?? undefined);
  if (!ymd) return '-';
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatCompletedDisplay(value: string | null | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function buildConfigureColumnsFieldList(args: {
  leadingColumns?: string[];
  availableFieldNames?: string[];
}): string[] {
  const leading = args.leadingColumns ?? [];
  const fromScheme = args.availableFieldNames ?? [];
  const core = [...leading, ...STANDARD_ACTIVITY_TABLE_COLUMNS, ...OPTIONAL_ACTIVITY_TABLE_COLUMNS];
  const coreSet = new Set(core);
  const extras = fromScheme.filter((name) => !coreSet.has(name));
  return [...core, ...extras];
}
