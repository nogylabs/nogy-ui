export type TimeCalendarActivity = {
  id: string;
  key: string;
  title: string;
  workspace: string;
  color: string | null;
  /** Lucide icon name from activity type (My Time / calendar). */
  icon?: string | null;
};

export type TimeCalendarDayEvent = {
  entryId: string;
  activityId: string;
  minutes: number;
  startMinute: number | null;
};

export type TimeCalendarPeriod = 'week' | 'month';

export type TimeCalendarViewMode = 'table' | 'calendar';

export type TimeDayEntryMeta = {
  totalMinutes: number;
  entries: Array<{ id: string; minutes: number; version: number }>;
};

export type TimeEntriesByActivity = Record<string, Record<string, TimeDayEntryMeta>>;