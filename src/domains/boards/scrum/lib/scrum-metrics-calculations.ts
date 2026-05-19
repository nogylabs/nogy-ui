import type { ScrumSprint, ScrumTask } from './scrum-types';

export const SCRUM_TASK_TYPES = ['feature', 'bug', 'task', 'story'] as const;
export type ScrumTaskTypeMetric = (typeof SCRUM_TASK_TYPES)[number];

export function isScrumTaskDone(task: ScrumTask): boolean {
  return Boolean(task.done || task.status === 'done' || task.status === 'completed');
}

export type TypePerformanceStat = {
  type: ScrumTaskTypeMetric;
  count: number;
  completed: number;
  points: number;
  rate: number;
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
  completedTasks: ScrumTask[];
  totalStoryPoints: number;
  completedStoryPoints: number;
  velocityPct: number;
  taskCompletionPct: number;
  typeStats: TypePerformanceStat[];
  committed: CommittedPerformanceStats;
};

export function computeTypeStats(sprintTasks: ScrumTask[]): TypePerformanceStat[] {
  return SCRUM_TASK_TYPES.map((type) => {
    const typeTasks = sprintTasks.filter((t) => t.type === type);
    const typeCompleted = typeTasks.filter(isScrumTaskDone);
    const points = typeCompleted.reduce((sum, t) => sum + t.storyPoints, 0);
    const rate = typeTasks.length > 0 ? (typeCompleted.length / typeTasks.length) * 100 : 0;
    return { type, count: typeTasks.length, completed: typeCompleted.length, points, rate };
  }).filter((s) => s.count > 0);
}

export function computeCommittedPerformance(sprintTasks: ScrumTask[], completedTasks: ScrumTask[]): CommittedPerformanceStats {
  const committedTasks = Math.floor(sprintTasks.length * 0.7);
  const creepTasks = sprintTasks.length - committedTasks;
  const committedCompleted = Math.floor(completedTasks.length * 0.8);
  const committedNotCompleted = Math.max(0, committedTasks - committedCompleted);
  const creepCompleted = Math.max(0, completedTasks.length - committedCompleted);
  const creepNotCompleted = Math.max(0, creepTasks - creepCompleted);
  const total = Math.max(1, committedTasks + creepTasks);
  return {
    committedTasks,
    creepTasks,
    committedCompleted,
    committedNotCompleted,
    creepCompleted,
    creepNotCompleted,
    committedCompletedPct: (committedCompleted / total) * 100,
    committedNotCompletedPct: (committedNotCompleted / total) * 100,
    creepCompletedPct: (creepCompleted / total) * 100,
    creepNotCompletedPct: (creepNotCompleted / total) * 100,
    total,
  };
}

export function computeSprintPerformance(sprintTasks: ScrumTask[]): SprintPerformanceSnapshot {
  const completedTasks = sprintTasks.filter(isScrumTaskDone);
  const totalStoryPoints = sprintTasks.reduce((sum, t) => sum + t.storyPoints, 0);
  const completedStoryPoints = completedTasks.reduce((sum, t) => sum + t.storyPoints, 0);
  const velocityPct = totalStoryPoints > 0 ? (completedStoryPoints / totalStoryPoints) * 100 : 0;
  const taskCompletionPct = sprintTasks.length > 0 ? (completedTasks.length / sprintTasks.length) * 100 : 0;
  return {
    completedTasks,
    totalStoryPoints,
    completedStoryPoints,
    velocityPct,
    taskCompletionPct,
    typeStats: computeTypeStats(sprintTasks),
    committed: computeCommittedPerformance(sprintTasks, completedTasks),
  };
}

export type BoardMetricsOverview = {
  avgVelocity: number;
  overallCompletionPct: number;
  totalSprints: number;
  completedSprints: number;
  teamSize: number;
};

export function computeBoardMetricsOverview(
  sprints: ScrumSprint[],
  tasks: ScrumTask[],
  teamSize: number
): BoardMetricsOverview {
  const completedSprints = sprints.filter((s) => s.status === 'completed');
  const allSprintTasks = tasks.filter((t) => t.sprintId);
  const completedSprintTasks = allSprintTasks.filter(isScrumTaskDone);
  const totalStoryPoints = completedSprintTasks.reduce((sum, t) => sum + t.storyPoints, 0);
  const avgVelocity = completedSprints.length > 0 ? totalStoryPoints / completedSprints.length : 0;
  const overallCompletionPct =
    allSprintTasks.length > 0 ? (completedSprintTasks.length / allSprintTasks.length) * 100 : 0;
  return {
    avgVelocity,
    overallCompletionPct,
    totalSprints: sprints.length,
    completedSprints: completedSprints.length,
    teamSize,
  };
}

export function tasksForSprint(tasks: ScrumTask[], sprintId: string): ScrumTask[] {
  return tasks.filter((t) => t.sprintId === sprintId);
}
