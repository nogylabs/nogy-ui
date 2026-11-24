import { deriveActivityPermissions, READ_ONLY } from '../activity-permissions';
import type { WorkspaceCapabilities } from '../workspace-capabilities.types';

function expect(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

const guestCaps: WorkspaceCapabilities = {
  canAccessWorkspaceSettings: false,
  canConfigureWorkspace: false,
  canManageBoards: false,
  canViewActivities: true,
  canCreateActivities: false,
  canEditActivities: false,
  canTransitionActivities: false,
  canAssignActivities: false,
  canComment: true,
  canAddAttachments: false,
  canArchiveActivities: false,
  canManageOthersTime: false,
};

const memberCaps: WorkspaceCapabilities = {
  canAccessWorkspaceSettings: true,
  canConfigureWorkspace: false,
  canManageBoards: false,
  canViewActivities: true,
  canCreateActivities: true,
  canEditActivities: true,
  canTransitionActivities: true,
  canAssignActivities: true,
  canComment: true,
  canAddAttachments: true,
  canArchiveActivities: true,
  canManageOthersTime: false,
};

const adminCaps: WorkspaceCapabilities = {
  ...memberCaps,
  canManageBoards: true,
  canConfigureWorkspace: true,
  canManageOthersTime: true,
};

{
  const p = deriveActivityPermissions(undefined);
  expect(JSON.stringify(p) === JSON.stringify({ ...READ_ONLY, canView: false }), 'undefined caps fail closed');
}

{
  const p = deriveActivityPermissions(guestCaps);
  expect(p.canView === true && p.canComment === true, 'guest view+comment');
  expect(p.canEdit === false && p.canCreate === false, 'guest no writes');
  expect(p.canAttach === false, 'guest no attach');
}

{
  const p = deriveActivityPermissions(memberCaps);
  expect(p.canEdit === true && p.canMove === true, 'member edit+move');
  expect(p.canManageBoards === false, 'member no manage boards');
}

{
  const p = deriveActivityPermissions(adminCaps);
  expect(p.canManageBoards === true && p.canManageOthersTime === true, 'manager time+boards');
}

{
  const p = deriveActivityPermissions(memberCaps, { activityArchived: true });
  expect(p.canEdit === false && p.canComment === false, 'archived locks writes');
}

console.log('activity-permissions.test.ts: ok');