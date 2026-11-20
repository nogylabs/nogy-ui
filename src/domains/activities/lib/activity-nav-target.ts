/** Target for context-aware activity open (NGDEV-462 / NGB-107). */
export type ActivityNavTarget = {
  id: string;
  key?: string;
  workspaceId?: string;
};

export function activityFullPagePath(target: { workspaceId: string; key: string }): string {
  return `/workspaces/${target.workspaceId}/activities/${encodeURIComponent(target.key)}`;
}
