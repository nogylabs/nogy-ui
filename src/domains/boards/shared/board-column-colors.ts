type BoardColumnLike = { name: string; color?: string | null };

/** Default header stripe colors when column.color is unset (SCRUM/Kanban). */
const COLUMN_NAME_COLORS: Record<string, string> = {
  'To Do': '#E4E7EC',
  'In Progress': '#BFDBFE',
  'In Review': '#E9D5FF',
  Blocked: '#FECACA',
  Done: '#D5E8D4',
};

export function resolveBoardColumnColor(column: BoardColumnLike): string | null {
  if (column.color?.trim()) return column.color.trim();
  return COLUMN_NAME_COLORS[column.name] ?? null;
}
