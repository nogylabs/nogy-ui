/**
 * Dev / Storybook-only client metrics helpers. Production UI uses server metrics (NG-503).
 */
import type { ScrumSprint, ScrumTask } from './scrum-types';
import type {
  BoardMetricsOverview,
  CommittedPerformanceStats,
  ScrumTaskTypeMetric,
  SprintPerformanceSnapshot,
  TypePerformanceStat,
} from './scrum-metrics-types';
import { SCRUM_TASK_TYPES } from './scrum-metrics-types';

export type {
  BoardMetricsOverview,
  CommittedPerformanceStats,
  SprintPerformanceSnapshot,
  TypePerformanceStat,
  ScrumTaskTypeMetric,
} from './scrum-metrics-types';
export { SCRUM_TASK_TYPES } from './scrum-metrics-types';

export function isScrumTaskDone(task: ScrumTask): boolean {
  return Boolean(task.done || task.status === 'done' || task.status === 'completed');
}

export function computeTypeStats(sprintTasks: ScrumTask[]): TypePerformanceStat[] {
  return SCRUM_TASK_TYPES.map((type) => {
    const typeTasks = sprintTasks.filter((t) => t.type === type);
    const typeCompleted = typeTasks.filter(isScrumTaskDone);
    const points = typeCompleted.reduce((sum, t) => sum + t.storyPoints, 0);
    const totalPoints = typeTasks.reduce((sum, t) => sum + t.storyPoints, 0);
    const rate = typeTasks.length > 0 ? (typeCompleted.length / typeTasks.length) * 100 : 0;
    const ratePoints = totalPoints > 0 ? (points / totalPoints) * 100 : 0;
    return {
      type,
      count: typeTasks.length,
      completed: typeCompleted.length,
      points,
      totalPoints,
      rate,
      ratePoints,
    };
  }).filter((s) => s.count > 0);
}

export function computeCommittedPerformance(
  sprintTasks: ScrumTask[],
  completedTasks: ScrumTask[],
): CommittedPerformanceStats {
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
  const committed = computeCommittedPerformance(sprintTasks, completedTasks);
  return {
    completedTasks,
    totalStoryPoints,
    completedStoryPoints,
    velocityPct,
    taskCompletionPct,
    typeStats: computeTypeStats(sprintTasks),
    committed,
    committedPoints: committed,
  };
}

export function computeBoardMetricsOverview(
  sprints: ScrumSprint[],
  tasks: ScrumTask[],
  teamSize: number,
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
    overallCompletionPointsPct: overallCompletionPct,
    totalSprints: sprints.length,
    completedSprints: completedSprints.length,
    teamSize,
  };
}

export function tasksForSprint(tasks: ScrumTask[], sprintId: string): ScrumTask[] {
  return tasks.filter((t) => t.sprintId === sprintId);
}
