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
  activityKey: string;
  title: string;
  workspaceId: string;
  workspaceName: string;
  statusName: string;
  statusCategory: string;
  assignee: ActivityQuickAssignee;
  updatedAtIso: string;
  completedAtIso: string | null;
};

