import type { PlanActivityApi } from '../model/planApi.types';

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

/** Inclusive end instant for timeline math (matches noon-based YMD bars). */
export function getPositionInTimeline(date: Date, timelineStart: Date, timelineEnd: Date): number {
  const totalDuration = timelineEnd.getTime() - timelineStart.getTime();
  if (totalDuration <= 0) return 0;
  const offset = date.getTime() - timelineStart.getTime();
  return Math.max(0, Math.min(100, (offset / totalDuration) * 100));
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

// --- Legacy monthly column generator (kept for callers that pass explicit start/end) ---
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

// --- Toolbar scale (MVP0: Month, Quarter, Year — session-only state; UTC calendar math) ---

export type PlanToolbarScale = 'month' | 'quarter' | 'year';

export const TOOLBAR_VISIBLE_COUNT: Record<PlanToolbarScale, number> = {
  month: 3,
  quarter: 3,
  year: 3,
};

/** Pan step per ← / → click: one month, one quarter, or one year (not full viewport width). */
export const TOOLBAR_PAN_STEP: Record<PlanToolbarScale, number> = {
  month: 1,
  quarter: 1,
  year: 1,
};

export const YEAR_COLUMN_MIN_PX = 240;

export function utcNoon(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m, d, 12, 0, 0, 0));
}

export function startOfUtcMonth(d: Date): Date {
  return utcNoon(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

export function addUtcMonths(d: Date, delta: number): Date {
  const x = new Date(d.getTime());
  x.setUTCMonth(x.getUTCMonth() + delta);
  return x;
}

export function endOfUtcMonth(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 23, 59, 59, 999));
}

export function quarterIndexFromUtcMonth(utcMonth: number): 0 | 1 | 2 | 3 {
  return Math.floor(utcMonth / 3) as 0 | 1 | 2 | 3;
}

export function startOfUtcQuarter(year: number, q: 0 | 1 | 2 | 3): Date {
  return utcNoon(year, q * 3, 1);
}

function dateToQuarter(d: Date): { y: number; q: 0 | 1 | 2 | 3 } {
  const y = d.getUTCFullYear();
  const q = quarterIndexFromUtcMonth(d.getUTCMonth());
  return { y, q };
}

function quarterToIndex(y: number, q: number): number {
  return y * 4 + q;
}

function indexToQuarter(idx: number): { y: number; q: 0 | 1 | 2 | 3 } {
  const y = Math.floor(idx / 4);
  let q = idx % 4;
  if (q < 0) q += 4;
  return { y, q: q as 0 | 1 | 2 | 3 };
}

/** First column start for Month scale: 3 months visible, centre month is the middle month. */
export function rangeStartFromCenterMonth(centerMs: number): Date {
  const c = new Date(centerMs);
  return startOfUtcMonth(addUtcMonths(c, -1));
}

/** First of 3 quarters: centre quarter is the middle quarter. */
export function rangeStartFromCenterQuarter(centerMs: number): Date {
  const d = new Date(centerMs);
  let { y, q } = dateToQuarter(d);
  let idx = quarterToIndex(y, q) - 1;
  if (idx < 0) idx = 0;
  const { y: y0, q: q0 } = indexToQuarter(idx);
  return startOfUtcQuarter(y0, q0);
}

/** Three calendar years: centre year is the middle year → start Jan 1 (centerYear - 1). */
export function rangeStartFromCenterYear(centerMs: number): Date {
  const cy = new Date(centerMs).getUTCFullYear();
  const startYear = Math.max(1970, cy - 1);
  return utcNoon(startYear, 0, 1);
}

export function rangeStartForScaleAndCenter(scale: PlanToolbarScale, centerMs: number): Date {
  switch (scale) {
    case 'month':
      return rangeStartFromCenterMonth(centerMs);
    case 'quarter':
      return rangeStartFromCenterQuarter(centerMs);
    case 'year':
      return rangeStartFromCenterYear(centerMs);
    default:
      return rangeStartFromCenterMonth(centerMs);
  }
}

export function computeViewEndInclusive(scale: PlanToolbarScale, rangeStart: Date): Date {
  switch (scale) {
    case 'month': {
      const lastMonthStart = addUtcMonths(startOfUtcMonth(rangeStart), TOOLBAR_VISIBLE_COUNT.month - 1);
      return endOfUtcMonth(lastMonthStart);
    }
    case 'quarter': {
      const lastQStart = addUtcMonths(rangeStart, 3 * (TOOLBAR_VISIBLE_COUNT.quarter - 1));
      return endOfUtcMonth(addUtcMonths(lastQStart, 2));
    }
    case 'year': {
      const y0 = rangeStart.getUTCFullYear();
      return utcNoon(y0 + TOOLBAR_VISIBLE_COUNT.year - 1, 11, 31);
    }
    default:
      return endOfUtcMonth(addUtcMonths(startOfUtcMonth(rangeStart), TOOLBAR_VISIBLE_COUNT.month - 1));
  }
}

export function getViewportMidMs(rangeStart: Date, scale: PlanToolbarScale): number {
  const end = computeViewEndInclusive(scale, rangeStart);
  return (rangeStart.getTime() + end.getTime()) / 2;
}

export function panRangeStart(rangeStart: Date, scale: PlanToolbarScale, dir: -1 | 1): Date {
  switch (scale) {
    case 'month':
      return addUtcMonths(rangeStart, dir * TOOLBAR_PAN_STEP.month);
    case 'quarter':
      return addUtcMonths(rangeStart, dir * TOOLBAR_PAN_STEP.quarter * 3);
    case 'year': {
      const y = rangeStart.getUTCFullYear() + dir * TOOLBAR_PAN_STEP.year;
      return utcNoon(Math.max(1970, y), 0, 1);
    }
    default:
      return rangeStart;
  }
}

export function collectPlanDatesMs(plan: {
  activities: PlanActivityApi[];
  milestones: { targetDate: string }[];
  releases: { startDate: string; releaseDate: string }[];
}): number[] {
  const out: number[] = [];
  const parse = (ymd: string) => {
    const [y, m, d] = ymd.split('-').map((x) => parseInt(x, 10));
    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0)).getTime();
  };
  const walk = (nodes: PlanActivityApi[]) => {
    for (const a of nodes) {
      if (a.startDate) out.push(parse(a.startDate));
      if (a.dueDate) out.push(parse(a.dueDate));
      if (a.children?.length) walk(a.children);
    }
  };
  walk(plan.activities);
  for (const m of plan.milestones) out.push(parse(m.targetDate));
  for (const r of plan.releases) {
    out.push(parse(r.startDate));
    out.push(parse(r.releaseDate));
  }
  return out;
}

/** Initial centre: midpoint of dated activity + marker instants, else “now”. */
export function initialCenterMs(plan: {
  activities: PlanActivityApi[];
  milestones: { targetDate: string }[];
  releases: { startDate: string; releaseDate: string }[];
}): number {
  const t = collectPlanDatesMs(plan);
  if (!t.length) return Date.now();
  return (Math.min(...t) + Math.max(...t)) / 2;
}

export function getToolbarTimelineColumns(scale: PlanToolbarScale, rangeStart: Date): Date[] {
  const out: Date[] = [];
  switch (scale) {
    case 'month': {
      let cur = startOfUtcMonth(rangeStart);
      for (let i = 0; i < TOOLBAR_VISIBLE_COUNT.month; i++) {
        out.push(new Date(cur));
        cur = addUtcMonths(cur, 1);
      }
      break;
    }
    case 'quarter': {
      let cur = new Date(rangeStart.getTime());
      for (let i = 0; i < TOOLBAR_VISIBLE_COUNT.quarter; i++) {
        out.push(new Date(cur));
        cur = addUtcMonths(cur, 3);
      }
      break;
    }
    case 'year': {
      const y0 = rangeStart.getUTCFullYear();
      for (let i = 0; i < TOOLBAR_VISIBLE_COUNT.year; i++) {
        out.push(utcNoon(y0 + i, 0, 1));
      }
      break;
    }
    default:
      break;
  }
  if (!out.length) out.push(startOfUtcMonth(rangeStart));
  return out;
}

export function formatToolbarColumnLabel(scale: PlanToolbarScale, columnStart: Date): string {
  switch (scale) {
    case 'month':
      return columnStart.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    case 'quarter': {
      const q = quarterIndexFromUtcMonth(columnStart.getUTCMonth());
      return `Q${q + 1} ${columnStart.getUTCFullYear()}`;
    }
    case 'year':
      return String(columnStart.getUTCFullYear());
    default:
      return '';
  }
}

export function getTimelineMinWidthPx(scale: PlanToolbarScale): number {
  if (scale === 'year') return Math.max(800, TOOLBAR_VISIBLE_COUNT.year * YEAR_COLUMN_MIN_PX);
  if (scale === 'quarter') return Math.max(800, TOOLBAR_VISIBLE_COUNT.quarter * 100);
  return Math.max(800, TOOLBAR_VISIBLE_COUNT.month * 120);
}
