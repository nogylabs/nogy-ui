export function getAllActivityIdsForExpand(activities: { id: string; children?: { id: string; children?: unknown[] }[] }[]): string[] {
  const ids: string[] = [];
  const walk = (nodes: typeof activities) => {
    for (const n of nodes) {
      ids.push(n.id);
      if (n.children?.length) walk(n.children as typeof activities);
    }
  };
  walk(activities);
  return ids;
}

export function getPositionInTimeline(date: Date, timelineStart: Date, timelineEnd: Date): number {
  const totalDuration = timelineEnd.getTime() - timelineStart.getTime();
  if (totalDuration <= 0) return 0;
  const offset = date.getTime() - timelineStart.getTime();
  return Math.max(0, Math.min(100, (offset / totalDuration) * 100));
}

export function getTimelineColumns(timelineStart: Date, timelineEnd: Date): Date[] {
  const columns: Date[] = [];
  const current = new Date(Date.UTC(timelineStart.getUTCFullYear(), timelineStart.getUTCMonth(), 1));
  const endMs = timelineEnd.getTime();
  while (current.getTime() <= endMs) {
    columns.push(new Date(current));
    current.setUTCMonth(current.getUTCMonth() + 1);
  }
  if (columns.length === 0) {
    columns.push(new Date(timelineStart));
  }
  return columns;
}

export function formatDateRangeYmd(startYmd: string, endYmd: string): string {
  const parse = (ymd: string) => {
    const [y, m, d] = ymd.split('-').map((x) => parseInt(x, 10));
    return new Date(Date.UTC(y, m - 1, d));
  };
  const start = parse(startYmd);
  const end = parse(endYmd);
  const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return `${fmt(start)} - ${fmt(end)}`;
}
