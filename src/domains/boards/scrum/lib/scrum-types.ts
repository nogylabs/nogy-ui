export type ScrumViewMode = 'backlog' | 'activeSprint' | 'metrics';

export type SprintStatus = 'planning' | 'active' | 'completed';

export interface ScrumSprint {
  id: string;
  name: string;
  goal: string;
  durationWeeks: number;
  startDate?: string;
  endDate?: string;
  status: SprintStatus;
  completedTasks: number;
  totalTasks: number;
}

export interface ScrumTask {
  canonicalPath?: string;
  id: string;
  key: string;
  title: string;
  description: string;
  assigneeName: string;
  assigneeId?: string;
  assigneeAvatarFileId?: string | null;
  priority: 'low' | 'medium' | 'high' | 'critical';
  storyPoints: number;
  status: string;
  /** Raw activity type key for toolbar type filter parity with Kanban. */
  activityTypeKey?: string;
  /** Reporter user id for toolbar reporter filter. */
  reporterId?: string;
  sprintId?: string;
  type: 'feature' | 'bug' | 'task' | 'story';
  activityTypeIcon?: string | null;
  activityTypeColor?: string | null;
  done?: boolean;
  /** ISO timestamp for completed activities (ceremony sort). */
  completedAt?: string | null;
}

export interface ScrumTeamMember {
  id: string;
  name: string;
  role: string;
  userId?: string;
  avatarFileId?: string | null;
  email?: string;
}

export type RetroColumnKey = 'wentWell' | 'toImprove' | 'actionItems' | 'shoutouts';

export interface RetroCard {
  id: string;
  column: RetroColumnKey;
  text: string;
  votes: number;
}

export interface CeremonyConfig {
  taskReviewMinutes: number;
  performanceMinutes: number;
  retroMinutes: number;
}
