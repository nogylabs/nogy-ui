import { KANBAN_COLUMN_COLOR_OPTIONS } from '../../../shared/lib/kanbanColumnColors';

type BoardColumnLike = { name: string; color?: string | null };

/** Saturated header stripes — parity with My Work / column color picker (NG-757-P8 Ph6). */
const COLUMN_NAME_COLORS: Record<string, string> = {
  'To Do': '#64748b',
  'Ready': '#64748b',
  'In Progress': '#3b82f6',
  'Active': '#3b82f6',
  'In Review': '#a855f7',
  Review: '#a855f7',
  Blocked: '#ef4444',
  Done: '#22c55e',
  Completed: '#22c55e',
};

/** Legacy pastel defaults previously used as board column.color — remap to solid accents. */
const LEGACY_PASTEL_TO_SOLID: Record<string, string> = {
  '#E4E7EC': '#64748b',
  '#e4e7ec': '#64748b',
  '#BFDBFE': '#3b82f6',
  '#bfdbfe': '#3b82f6',
  '#E9D5FF': '#a855f7',
  '#e9d5ff': '#a855f7',
  '#FECACA': '#ef4444',
  '#fecaca': '#ef4444',
  '#D5E8D4': '#22c55e',
  '#d5e8d4': '#22c55e',
  '#F9FAFB': '#64748b',
  '#f9fafb': '#64748b',
  '#EFF8FF': '#3b82f6',
  '#eff8ff': '#3b82f6',
};

const PICKER_VALUES = new Set(KANBAN_COLUMN_COLOR_OPTIONS.map((c) => c.value.toLowerCase()));

function normalizeAccent(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;
  const legacy = LEGACY_PASTEL_TO_SOLID[trimmed] ?? LEGACY_PASTEL_TO_SOLID[trimmed.toLowerCase()];
  if (legacy) return legacy;
  if (PICKER_VALUES.has(trimmed.toLowerCase())) {
    return KANBAN_COLUMN_COLOR_OPTIONS.find((c) => c.value.toLowerCase() === trimmed.toLowerCase())!.value;
  }
  return trimmed;
}

export function resolveBoardColumnColor(column: BoardColumnLike): string | null {
  if (column.color?.trim()) return normalizeAccent(column.color);
  const byName = COLUMN_NAME_COLORS[column.name];
  return byName ?? null;
}
