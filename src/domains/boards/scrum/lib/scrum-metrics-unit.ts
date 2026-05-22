import type { CommittedPerformanceStats } from './scrum-metrics-types';

export type MetricsDisplayUnit = 'activities' | 'storyPoints';

export function pickCommittedStats(
  activities: CommittedPerformanceStats,
  storyPoints: CommittedPerformanceStats,
  unit: MetricsDisplayUnit,
): CommittedPerformanceStats {
  return unit === 'storyPoints' ? storyPoints : activities;
}

export function formatBucketValue(value: number, unit: MetricsDisplayUnit): string {
  if (unit === 'storyPoints') {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  }
  return String(Math.round(value));
}
