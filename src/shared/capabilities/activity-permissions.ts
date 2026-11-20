import type { WorkspaceCapabilities } from './workspace-capabilities.types';

export type ActivityPermissions = {
  canView: boolean;
  canEdit: boolean;
  canTransition: boolean;
  canAssign: boolean;
  canCreate: boolean;
  canComment: boolean;
  canAttach: boolean;
  canArchive: boolean;
  canMove: boolean;
  canManageBoards: boolean;
  canLogTime: boolean;
  canManageOthersTime: boolean;
};

export const READ_ONLY: ActivityPermissions = {
  canView: false,
  canEdit: false,
  canTransition: false,
  canAssign: false,
  canCreate: false,
  canComment: false,
  canAttach: false,
  canArchive: false,
  canMove: false,
  canManageBoards: false,
  canLogTime: false,
  canManageOthersTime: false,
};

export type DeriveActivityPermissionsContext = {
  activityArchived?: boolean;
  workspaceArchived?: boolean;
};

function archivedWriteLock(ctx: DeriveActivityPermissionsContext): boolean {
  return Boolean(ctx.activityArchived || ctx.workspaceArchived);
}

export function deriveActivityPermissions(
  caps: WorkspaceCapabilities | undefined | null,
  ctx: DeriveActivityPermissionsContext = {},
): ActivityPermissions {
  if (!caps) {
    return { ...READ_ONLY, canView: false };
  }

  const locked = archivedWriteLock(ctx);

  const canView = caps.canViewActivities === true;
  const canEdit = !locked && caps.canEditActivities === true;
  const canTransition = !locked && caps.canTransitionActivities === true;
  const canAssign = !locked && caps.canAssignActivities === true;
  const canCreate = !locked && caps.canCreateActivities === true;
  const canComment = !locked && caps.canComment === true;
  const canAttach = !locked && caps.canAddAttachments === true;
  const canArchive = !locked && caps.canArchiveActivities === true;
  const canManageBoards = !locked && caps.canManageBoards === true;
  const canLogTime = canEdit;
  const canManageOthersTime = !locked && caps.canManageOthersTime === true;
  const canMove = canEdit && canCreate;

  return {
    canView,
    canEdit,
    canTransition,
    canAssign,
    canCreate,
    canComment,
    canAttach,
    canArchive,
    canMove,
    canManageBoards,
    canLogTime,
    canManageOthersTime,
  };
}