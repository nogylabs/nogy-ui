/** Shared sprint metrics DTO shapes for UI panels (NG-503). */

export const SCRUM_TASK_TYPES = ['feature', 'bug', 'task', 'story'] as const;
export type ScrumTaskTypeMetric = (typeof SCRUM_TASK_TYPES)[number];

export type TypePerformanceStat = {
  type: ScrumTaskTypeMetric;
  count: number;
  completed: number;
  points: number;
  totalPoints: number;
  rate: number;
  ratePoints: number;
};

export type CommittedPerformanceStats = {
  committedTasks: number;
  creepTasks: number;
  committedCompleted: number;
  committedNotCompleted: number;
  creepCompleted: number;
  creepNotCompleted: number;
  committedCompletedPct: number;
  committedNotCompletedPct: number;
  creepCompletedPct: number;
  creepNotCompletedPct: number;
  total: number;
};

export type SprintPerformanceSnapshot = {
  completedTasks: unknown[];
  totalStoryPoints: number;
  completedStoryPoints: number;
  velocityPct: number;
  taskCompletionPct: number;
  typeStats: TypePerformanceStat[];
  committed: CommittedPerformanceStats;
  committedPoints: CommittedPerformanceStats;
};

export type BoardMetricsOverview = {
  avgVelocity: number;
  overallCompletionPct: number;
  overallCompletionPointsPct: number;
  totalSprints: number;
  completedSprints: number;
  teamSize: number;
};
