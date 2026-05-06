export type ActivityQuickAssignee = { id: string; email: string; fullName: string | null } | null;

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

