import { activityHref } from '../../../shared/routing/readable-path';
/** Target for context-aware activity open (NGDEV-462 / NGB-107). */
export type ActivityNavTarget = {
  canonicalPath?: string;
  id: string;
  key?: string;
  workspaceId?: string;
};

export function activityFullPagePath(target: { workspaceId: string; id: string; canonicalPath?: string }): string {
  return activityHref(target.workspaceId, target.id, target.canonicalPath);
}
