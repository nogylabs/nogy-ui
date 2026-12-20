export type WorkspaceCapabilities = {
  workspaceType?:string;
  lifecycleStatus?: 'ACTIVE' | 'ARCHIVED';
  canAccessWorkspaceSettings: boolean;
  canConfigureWorkspace: boolean;
  /** Owner or manager with CONFIGURE_WORKSPACE on an active workspace (portal registry rule). */
  canManagePortals?: boolean;
  /** Member, manager, owner or instance administrator can open Portal settings. */
  canViewPortalSettings?: boolean;
  /** Service Desk owner, manager or member can open Customers & access. */
  canAccessDeskCustomers?: boolean;
  canManageBoards: boolean;
  canViewWiki?: boolean;
  canEditWiki?: boolean;
  canManageWiki?: boolean;
  canViewWhiteboard?: boolean;
  canEditWhiteboard?: boolean;
  canManageWhiteboard?: boolean;
  canViewArchive?: boolean;
  canArchiveActivities?: boolean;
  canArchiveWikiPages?: boolean;
  canArchiveWhiteboards?: boolean;
  canRestoreArchivedItems?: boolean;
  canDeleteArchivedItems?: boolean;
  canViewActivities?: boolean;
  canCreateActivities?: boolean;
  canEditActivities?: boolean;
  canTransitionActivities?: boolean;
  canAssignActivities?: boolean;
  canComment?: boolean;
  canAddAttachments?: boolean;
  canManageOthersTime?: boolean;
  archiveCounts?: { activities: number; wikiPages: number; whiteboards: number; total: number };
};