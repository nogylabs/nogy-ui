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
  /** Activity type Lucide icon name (My Work / shared card chrome). */
  activityTypeIcon?: string | null;
  /** Activity type color for the icon. */
  activityTypeColor?: string | null;
  priorityName?: string | null;
  priorityKey?: string | null;
  dueDateIso?: string | null;
  updatedAtIso?: string;
  assignee?: KanbanCardAssignee;
  reporter?: KanbanCardAssignee;
  /** Total spent minutes (direct + children) when known. */
  spentMinutes?: number | null;
  /** Open AUTOMATIC WorkSession start (ISO). */
  activeSessionStartedAt?: string | null;
  longRunning?: boolean;
};

export type KanbanColumnMeta = {
  id: string;
  title: string;
  count?: number;
};
