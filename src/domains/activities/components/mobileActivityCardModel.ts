export type MobileActivityPriority = {
  key: string;
  label: string;
  color: string | null;
};

export type MobileActivityCardModel = {
  id: string;
  key: string;
  summary: string;
  description?: string | null;
  createdAt?: string | null;
  workspace?: { id: string; name: string; slug?: string } | null;
  parent?: { id?: string; key?: string; summary?: string | null } | null;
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
};
