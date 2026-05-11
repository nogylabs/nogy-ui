export type PlanActivityType = 'Feature' | 'Story' | 'Task' | 'Bug' | 'Sub-task';

export type PlanActivityStatus = 'to-do' | 'in-progress' | 'done';

export type PlanActivityPriority = 'low' | 'medium' | 'high' | 'critical';

export interface PlanRoadmapActivity {
  id: string;
  key: string;
  name: string;
  type: PlanActivityType;
  status: PlanActivityStatus;
  priority: PlanActivityPriority;
  assignee: string;
  startDate: Date;
  endDate: Date;
  progress: number;
  parentId?: string;
  children?: PlanRoadmapActivity[];
  level?: number;
}

export type PlanMilestoneType = 'release' | 'deadline' | 'review';

export interface PlanMilestone {
  id: string;
  name: string;
  date: Date;
  type: PlanMilestoneType;
}
