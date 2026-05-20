/** Toolbar title: `{WORKSPACE_KEY} {board name}` (matches Create Board preview / hub convention). */
export function formatBoardToolbarTitle(workspaceSlug: string | undefined, boardName: string): string {
  const key = (workspaceSlug || '').trim().toUpperCase();
  const name = boardName.trim();
  if (!key) return name;
  if (name.toUpperCase().startsWith(`${key} `)) return name;
  return `${key} ${name}`;
}
