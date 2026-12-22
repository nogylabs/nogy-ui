export type MobileActivityPriority = {
  key: string;
  label: string;
  color: string | null;
};

export type MobileActivityCardModel = {
  canonicalPath?: string;
  id: string;
  key: string;
  summary: string;
  description?: string | null;
  createdAt?: string | null;
  lastActivityAt?: string | null;
  lastActivityType?: string | null;
  workspace?: { id: string; name: string; slug?: string } | null;
  parent?: { id?: string; key?: string; summary?: string | null } | null;
  /** When known (workspace tree), used for move hierarchy warning. */
  treeHasChildren?: boolean;
  activityType?: { key?: string; name?: string; icon?: string | null; color?: string | null } | null;
  currentStatus: {
    name: string;
    color?: string | null;
    category: string;
  };
  assignee?: {
    id: string;
    email: string;
    fullName?: string | null;
    avatarFileId?: string | null;
  } | null;
  priority?: MobileActivityPriority | null;
  priorityOption?: { id?: string; key?: string; name: string; color?: string | null } | null;
};
