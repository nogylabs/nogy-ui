/** Kanban board `configuration` flag (NG-115 Ph5) — mirrors core `kanban-board-configuration.ts`. */
export function isDefaultAssigneeFilterCurrentUser(configuration: unknown): boolean {
  if (!configuration || typeof configuration !== 'object' || Array.isArray(configuration)) {
    return false;
  }
  return (configuration as Record<string, unknown>).defaultAssigneeFilterCurrentUser === true;
}
