import type { PlanRoadmapActivity } from '../model/planView.types';
import { timelineEnd, timelineStart } from '../mock/roadmapMocks';

export function getAllActivities(activities: PlanRoadmapActivity[]): PlanRoadmapActivity[] {
  const all: PlanRoadmapActivity[] = [];
  activities.forEach((activity) => {
    all.push(activity);
    if (activity.children) {
      all.push(...getAllActivities(activity.children));
    }
  });
  return all;
}

export function getPositionInTimeline(date: Date): number {
  const totalDuration = timelineEnd.getTime() - timelineStart.getTime();
  const offset = date.getTime() - timelineStart.getTime();
  return Math.max(0, Math.min(100, (offset / totalDuration) * 100));
}

export function getTimelineColumns(): Date[] {
  const columns: Date[] = [];
  const current = new Date(timelineStart);
  while (current <= timelineEnd) {
    columns.push(new Date(current));
    current.setMonth(current.getMonth() + 1);
  }
  return columns;
}

export function formatDateRange(start: Date, end: Date): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${fmt(start)} - ${fmt(end)}`;
}
