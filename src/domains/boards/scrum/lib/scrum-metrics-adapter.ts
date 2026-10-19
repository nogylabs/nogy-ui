import type { SprintMetricsDto, SprintMetricsOverviewDto } from '../api/scrum-api';
import type {
  BoardMetricsOverview,
  CommittedPerformanceStats,
  ScrumTaskTypeMetric,
  SprintPerformanceSnapshot,
  TypePerformanceStat,
} from './scrum-metrics-types';
import { SCRUM_TASK_TYPES } from './scrum-metrics-types';

function asTaskType(raw: string): ScrumTaskTypeMetric {
  const k = raw.toLowerCase();
  if (SCRUM_TASK_TYPES.includes(k as ScrumTaskTypeMetric)) return k as ScrumTaskTypeMetric;
  if (k.includes('bug')) return 'bug';
  if (k.includes('story')) return 'story';
  if (k.includes('feature')) return 'feature';
  return 'task';
}

function mapBuckets(dto: SprintMetricsDto['committedPerformance']['activities']): CommittedPerformanceStats {
  return { ...dto };
}

export function apiOverviewToBoardMetrics(dto: SprintMetricsOverviewDto): BoardMetricsOverview {
  return {
    avgVelocity: dto.avgVelocity,
    overallCompletionPct: dto.overallCompletionPct,
    overallCompletionPointsPct: dto.overallCompletionPointsPct ?? dto.overallCompletionPct,
    totalSprints: dto.totalSprints,
    completedSprints: dto.completedSprints,
    teamSize: dto.teamSize,
  };
}

export function apiMetricsToPerformanceSnapshot(dto: SprintMetricsDto): SprintPerformanceSnapshot {
  const typeStats: TypePerformanceStat[] = dto.performanceByType.map((row) => ({
    type: asTaskType(row.type),
    count: row.total,
    completed: row.completed,
    points: row.completedPoints ?? row.points,
    totalPoints: row.totalPoints ?? row.total,
    rate: Math.round(row.rate),
    ratePoints: Math.round(row.ratePoints ?? row.rate),
  }));

  const committed = mapBuckets(dto.committedPerformance.activities);
  const committedPoints = mapBuckets(dto.committedPerformance.storyPoints);

  return {
    completedTasks: [],
    totalStoryPoints: dto.totalStoryPoints,
    completedStoryPoints: dto.completedStoryPoints,
    velocityPct: dto.velocityPct,
    taskCompletionPct: dto.taskCompletionPct,
    typeStats,
    committed,
    committedPoints,
  };
}
