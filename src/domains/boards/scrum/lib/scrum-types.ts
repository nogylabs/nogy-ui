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
  id: string;
  title: string;
  description: string;
  assigneeName: string;
  assigneeId?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  storyPoints: number;
  status: string;
  sprintId?: string;
  type: 'feature' | 'bug' | 'task' | 'story';
  done?: boolean;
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
