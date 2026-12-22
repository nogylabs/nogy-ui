/** Matches `UserLiteDto` subset from `/api/home/summary` and `/api/my-work/activities`. */
export type ActivityQuickAssignee = {
  id: string;
  email: string;
  fullName: string | null;
  avatarFileId?: string | null;
  avatarVersion?: string | null;
  avatarUrl?: string | null;
} | null;

export type ActivityQuickItem = {
  canonicalPath?: string;
  activityId?: string;
  activityKey: string;
  title: string;
  workspaceId: string;
  workspaceName: string;
  statusKey?: string;
  statusName: string;
  statusCategory: string;
  assignee: ActivityQuickAssignee;
  reporterId?: string | null;
  reporter?: ActivityQuickAssignee;
  updatedAtIso: string;
  completedAtIso: string | null;
};

