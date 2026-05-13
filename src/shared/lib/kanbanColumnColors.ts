/** Shared with Kanban column configuration and workspace Plan milestone/release line colors (NG-071). */
export const KANBAN_COLUMN_COLOR_OPTIONS: { name: string; value: string }[] = [
  { name: 'Gray', value: '#64748b' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Green', value: '#22c55e' },
  { name: 'Yellow', value: '#eab308' },
  { name: 'Orange', value: '#f97316' },
  { name: 'Red', value: '#ef4444' },
  { name: 'Purple', value: '#a855f7' },
  { name: 'Pink', value: '#ec4899' },
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Cyan', value: '#06b6d4' },
];

/** Fallback when API returns legacy rows — not part of `KANBAN_COLUMN_COLOR_OPTIONS`. */
export const PLAN_MARKER_DEFAULT_LINE_COLOR = '#98A2B3';
