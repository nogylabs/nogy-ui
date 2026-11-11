/** Minimal Kanban DTOs — no board domain types (NG-757-P2). */

export type KanbanCardFieldKey =
  | 'status'
  | 'priority'
  | 'dueDate'
  | 'workspace'
  | 'assignee'
  | 'reporter'
  | 'updated';

export type KanbanCardAssignee = {
  id: string;
  email: string;
  fullName?: string | null;
  avatarFileId?: string | null;
} | null;

export type KanbanCardData = {
  id: string;
  activityKey: string;
  title: string;
  workspaceName?: string;
  statusName?: string;
  statusCategory?: string;
  priorityName?: string | null;
  priorityKey?: string | null;
  dueDateIso?: string | null;
  updatedAtIso?: string;
  assignee?: KanbanCardAssignee;
  reporter?: KanbanCardAssignee;
};

export type KanbanColumnMeta = {
  id: string;
  title: string;
  count?: number;
};
