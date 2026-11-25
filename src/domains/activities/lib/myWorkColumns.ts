import type { UiPreferencesV1 } from '../../../shared/lib/uiPreferences';
import type { KanbanCardFieldKey } from '../../../shared/components/kanban';
import {
  DEFAULT_MY_WORK_QUADRANTS,
  mergeQuadrantsWithDefaults,
  type MyWorkQuadrantId,
  type QuadrantPrefs,
} from './myWorkQuadrants';

export type MyWorkColumnKey =
  | 'needsAttention'
  | 'readyToStart'
  | 'activeWork'
  | 'waiting'
  | 'recentlyCompleted';

export const MY_WORK_COLUMN_KEYS: MyWorkColumnKey[] = [
  'needsAttention',
  'readyToStart',
  'activeWork',
  'waiting',
  'recentlyCompleted',
];

export type RecentlyCompletedFilter = 'all' | 'assigned' | 'reported';

export type MyWorkColumnsUiPrefs = NonNullable<UiPreferencesV1['myWork']>['columns'];

export const DEFAULT_MY_WORK_COLUMN_ORDER: MyWorkColumnKey[] = [...MY_WORK_COLUMN_KEYS];

export const DEFAULT_RECENTLY_COMPLETED_FILTER: RecentlyCompletedFilter = 'all';

/** Always rendered on every card (like key + summary) — not in Customize picker. NG-757-P7 */
export const MY_WORK_ALWAYS_ON_CARD_FIELDS: KanbanCardFieldKey[] = ['status', 'priority', 'dueDate'];

/** Optional extras only (Customize ≤3). Distinct from always-on chrome. */
export const MY_WORK_EXTRA_CARD_FIELD_OPTIONS: { key: KanbanCardFieldKey; label: string }[] = [
  { key: 'workspace', label: 'Workspace' },
  { key: 'assignee', label: 'Assignee' },
  { key: 'reporter', label: 'Reporter' },
  { key: 'updated', label: 'Last updated' },
];

/** @deprecated Use MY_WORK_EXTRA_CARD_FIELD_OPTIONS — kept for any legacy imports */
export const MY_WORK_CARD_FIELD_OPTIONS = MY_WORK_EXTRA_CARD_FIELD_OPTIONS;

export const DEFAULT_MY_WORK_CARD_FIELDS: KanbanCardFieldKey[] = [];


export const MY_WORK_COLUMN_LABELS: Record<MyWorkColumnKey, string> = {
  needsAttention: 'Needs Attention',
  readyToStart: 'Ready to Start',
  activeWork: 'Active Work',
  waiting: 'Waiting',
  recentlyCompleted: 'Recently Completed',
};

export const MY_WORK_COLUMN_SUBTITLES: Record<MyWorkColumnKey, string> = {
  needsAttention: 'Blocked, overdue, or urgent',
  readyToStart: 'Ready for you to begin',
  activeWork: 'In progress on your plate',
  waiting: 'Delegated or waiting on others',
  recentlyCompleted: 'Done in the last 7 days',
};

/** Default top-stripe colors (overridable via uiPreferences.myWork.columns.colors). NG-757-P6. */
export const MY_WORK_COLUMN_COLORS: Record<MyWorkColumnKey, string> = {
  needsAttention: '#ef4444',
  readyToStart: '#64748b',
  activeWork: '#3b82f6',
  waiting: '#eab308',
  recentlyCompleted: '#22c55e',
};

export type MyWorkColumnCard = {
  id: string;
  activityKey: string;
  title: string;
  workspaceId: string;
  workspaceName: string;
  statusKey: string;
  statusName: string;
  statusCategory: string;
  activityType?: {
    key: string;
    name: string;
    icon?: string | null;
    color?: string | null;
  } | null;
  assignee: { id: string; email: string; fullName?: string | null } | null;
  reporter: { id: string; email: string; fullName?: string | null } | null;
  reporterId: string | null;
  priorityKey: string | null;
  priorityName: string | null;
  dueDateIso: string | null;
  updatedAtIso: string;
  completedAtIso: string | null;
  spentMinutes?: number | null;
  activeSessionStartedAt?: string | null;
  columnKey: MyWorkColumnKey;
  waitingReason?: 'delegated' | 'workflow' | null;
};

export function columnDroppableId(columnKey: MyWorkColumnKey): string {
  return `my-work-col:${columnKey}`;
}

export function parseColumnDroppableId(id: string): MyWorkColumnKey | null {
  if (!id.startsWith('my-work-col:')) return null;
  const key = id.slice('my-work-col:'.length) as MyWorkColumnKey;
  return MY_WORK_COLUMN_KEYS.includes(key) ? key : null;
}

export function mergeMyWorkUiConfig(prefs: UiPreferencesV1 | null | undefined) {
  const quadrants = mergeQuadrantsWithDefaults(prefs?.myWork?.quadrants);
  const columns = prefs?.myWork?.columns ?? {};
  const orderRaw = columns.order?.filter((k): k is MyWorkColumnKey =>
    MY_WORK_COLUMN_KEYS.includes(k as MyWorkColumnKey),
  );
  const order =
    orderRaw && orderRaw.length === MY_WORK_COLUMN_KEYS.length
      ? orderRaw
      : [...DEFAULT_MY_WORK_COLUMN_ORDER];
  const visibility = { ...defaultVisibility(), ...(columns.visibility || {}) };
  const cardFieldKeys = normalizeCardFieldKeys(columns.cardFieldKeys);
  const recentlyCompletedFilter = columns.recentlyCompletedFilter ?? DEFAULT_RECENTLY_COMPLETED_FILTER;
  const columnLabels = { ...MY_WORK_COLUMN_LABELS, ...(columns.labels ?? {}) } as Record<
    MyWorkColumnKey,
    string
  >;
  const columnColors = { ...MY_WORK_COLUMN_COLORS, ...(columns.colors ?? {}) } as Record<
    MyWorkColumnKey,
    string
  >;
  return {
    quadrants,
    order,
    visibility,
    cardFieldKeys,
    recentlyCompletedFilter,
    columnLabels,
    columnColors,
  };
}

function defaultVisibility(): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const k of MY_WORK_COLUMN_KEYS) out[k] = true;
  return out;
}

/** Normalize optional extras only — strips status/priority/due if legacy prefs stored them. */
export function normalizeCardFieldKeys(keys: string[] | undefined): KanbanCardFieldKey[] {
  const alwaysOn = new Set(MY_WORK_ALWAYS_ON_CARD_FIELDS);
  const allowed = new Set(MY_WORK_EXTRA_CARD_FIELD_OPTIONS.map((o) => o.key));
  const next = (keys || [])
    .filter((k): k is KanbanCardFieldKey => allowed.has(k as KanbanCardFieldKey) && !alwaysOn.has(k as KanbanCardFieldKey))
    .slice(0, 3);
  return next;
}

export function quadrantPrefsForColumn(
  columnKey: Exclude<MyWorkColumnKey, 'recentlyCompleted'>,
  quadrants: Record<MyWorkQuadrantId, QuadrantPrefs>,
): QuadrantPrefs {
  return quadrants[columnKey] ?? DEFAULT_MY_WORK_QUADRANTS[columnKey];
}

export function filterRecentlyCompletedItems(
  items: MyWorkColumnCard[],
  filter: RecentlyCompletedFilter,
  viewerUserId: string | null,
): MyWorkColumnCard[] {
  if (!viewerUserId || filter === 'all') return items;
  if (filter === 'assigned') return items.filter((i) => i.assignee?.id === viewerUserId);
  return items.filter((i) => i.reporterId === viewerUserId);
}
