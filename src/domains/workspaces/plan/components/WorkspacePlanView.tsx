import { activityHref } from '../../../../shared/routing/readable-path';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import * as LucideIcons from 'lucide-react';
import { ChevronDown, ChevronRight, Flag, Link2, Package, Trash2 } from 'lucide-react';
import ActivityDetailModal from '../../../activities/components/ActivityDetailModal';
import ActivityDetailOverlay from '../../../activities/components/ActivityDetailOverlay';
import { useActivityUpdatedSync } from '../../../activities/hooks/useActivityUpdatedSync';
import { useCloseDetailOnLocationChange } from '../../../activities/hooks/useCloseDetailOnLocationChange';
import useMediaQuery from '../../../../shared/hooks/useMediaQuery';
import { DETAIL_SPLIT_MEDIA_QUERY } from '../../../../shared/lib/viewportBreakpoints';
import { createRelationship, deleteRelationship } from '../../../relationships/api/relationships-api';
import ActionButton from '../../../../shared/components/ActionButton';
import ConfirmDeleteModal from '../../../../shared/components/ConfirmDeleteModal';
import { showToast } from '../../../../shared/components/toast';
import {
  normalizeStatusCategory,
  STATUS_CATEGORY_BAR_FILL,
  STATUS_CATEGORY_META,
} from '../../../../shared/lib/statusCategory';
import type { PlanActivityApi, PlanBlockEdgeApi, PlanMilestoneApi, PlanReleaseApi } from '../model/planApi.types';
import { useWorkspacePlan } from '../hooks/useWorkspacePlan';
import PlanTimelineToolbar from './PlanTimelineToolbar';
import PlanStatusChip from './PlanStatusChip';
import {
  computeViewEndInclusive,
  formatDateRangeYmd,
  formatToolbarColumnLabel,
  getPositionInTimeline,
  getTimelineColumns,
  getTimelineMinWidthPx,
  getToolbarTimelineColumns,
  getViewportMidMs,
  initialCenterMs,
  panRangeStart,
  rangeStartForScaleAndCenter,
  YEAR_COLUMN_MIN_PX,
  type PlanToolbarScale,
} from './planTimelineUtils';
import { KANBAN_COLUMN_COLOR_OPTIONS, PLAN_MARKER_DEFAULT_LINE_COLOR } from '../../../../shared/lib/kanbanColumnColors';
import PlanTimelineDependencyOverlay, { type PlanDependencyPreview } from './PlanTimelineDependencyOverlay';

const LEFT_W = 320;
const ROW_MIN_W = 1200;
const PLAN_ROW_HEIGHT = 52;
const DEFAULT_PLAN_MARKER_FORM_LINE = KANBAN_COLUMN_COLOR_OPTIONS[0]!.value;

/** Frozen Activity column while the plan timeline scrolls horizontally (NG-603 Ph2c). */
function planLeftStickyCell(background: string, width: number, zIndex = 20): CSSProperties {
  return {
    width,
    flexShrink: 0,
    position: 'sticky',
    left: 0,
    zIndex,
    background,
    borderRight: '1px solid #EAECF0',
  };
}

function parseUtcYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map((x) => parseInt(x, 10));
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0));
}

function addUtcDays(ymd: string, deltaDays: number): string {
  const t = parseUtcYmd(ymd).getTime() + deltaDays * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

function snapDeltaDays(deltaDays: number, scale: PlanToolbarScale): number {
  const step = scale === 'month' ? 1 : scale === 'quarter' ? 7 : 30;
  return Math.round(deltaDays / step) * step;
}

function ymdDiffDays(a: string, b: string): number {
  return Math.round((parseUtcYmd(b).getTime() - parseUtcYmd(a).getTime()) / 86400000);
}

function formatGhostScheduleDate(ymd: string): string {
  return parseUtcYmd(ymd).toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** X position for a % along the timeline track, relative to full row width (matches milestone header %). */
function timelineXCalc(percentAlongTimeline: number, leftWidth: number): string {
  const f = Math.max(0, Math.min(1, percentAlongTimeline / 100));
  return `calc(${leftWidth}px + (100% - ${leftWidth}px) * ${f})`;
}

function findPlanActivity(nodes: PlanActivityApi[], id: string): PlanActivityApi | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const child = findPlanActivity(node.children || [], id);
    if (child) return child;
  }
  return null;
}

function getDependencyOverlapDays(
  source: Pick<PlanActivityApi, 'dueDate'> | null,
  target: Pick<PlanActivityApi, 'startDate'> | null
): number {
  if (!source?.dueDate || !target?.startDate) return 0;
  return Math.max(0, ymdDiffDays(target.startDate, source.dueDate));
}

function isPlanActivityDescendant(parent: PlanActivityApi, candidateId: string): boolean {
  return parent.children.some((child) => child.id === candidateId || isPlanActivityDescendant(child, candidateId));
}

function TypeIcon({ icon, color }: { icon: string; color: string }) {
  const Cmp =
    (LucideIcons as unknown as Record<string, React.FC<{ size?: number; color?: string; style?: CSSProperties }>>)[icon] ||
    LucideIcons.Circle;
  return <Cmp size={16} color={color} style={{ flexShrink: 0 }} />;
}

type DragPreview = Record<string, { startDate: string; dueDate: string }>;
type PlanInteractionMode =
  | 'idle'
  | 'selecting'
  | 'moving-bar'
  | 'resizing-left'
  | 'resizing-right'
  | 'creating-dependency'
  | 'dragging-row'
  | 'draft-scheduling';
type PlanDropMode = 'before' | 'after' | 'inside';
type RowDropPreview = { draggedId: string; targetId: string; mode: PlanDropMode } | null;
type DependencyDropdownState = {
  edge: PlanBlockEdgeApi;
  x: number;
  y: number;
} | null;
type GhostSchedulePreview = {
  activityId: string;
  startDate: string;
  dueDate: string;
  leftPct: number;
  widthPct: number;
};

const PLAN_BAR_MOVE_THRESHOLD_PX = 5;
const PLAN_BAR_RESIZE_THRESHOLD_PX = 3;
const PLAN_DEPENDENCY_THRESHOLD_PX = 5;
const PLAN_ROW_DND_THRESHOLD_PX = 8;
const GHOST_SCHEDULE_HOVER_DELAY_MS = 100;
const GHOST_SCHEDULE_DURATION_DAYS = 30;

export default function WorkspacePlanView({
  workspaceId,
  workspaceName,
}: {
  workspaceId?: string;
  workspaceName?: string;
}) {
  const navigate = useNavigate();
  const {
    plan,
    loading,
    error,
    reload,
    capabilities,
    createMilestone,
    createRelease,
    updateMilestone,
    updateRelease,
    deleteMilestone,
    deleteRelease,
  } = useWorkspacePlan(workspaceId);
  useActivityUpdatedSync(reload);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const useOverlayPanel = useMediaQuery(DETAIL_SPLIT_MEDIA_QUERY);
  const closeDetail = useCallback(() => setSelectedId(null), []);
  useCloseDetailOnLocationChange(closeDetail);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [dragPreview, setDragPreview] = useState<DragPreview>({});
  const [dateOverrides, setDateOverrides] = useState<DragPreview>({});
  const [localBlockEdges, setLocalBlockEdges] = useState<PlanBlockEdgeApi[]>([]);
  const [hoveredBarId, setHoveredBarId] = useState<string | null>(null);
  const [rowDropPreview, setRowDropPreview] = useState<RowDropPreview>(null);
  const [dependencyPreview, setDependencyPreview] = useState<PlanDependencyPreview>(null);
  const [dependencyDropdown, setDependencyDropdown] = useState<DependencyDropdownState>(null);
  const [ghostSchedulePreview, setGhostSchedulePreview] = useState<GhostSchedulePreview | null>(null);
  const interactionModeRef = useRef<PlanInteractionMode>('idle');
  const suppressSelectionUntilRef = useRef(0);
  const ghostHoverTimerRef = useRef<number | null>(null);
  const ghostHoverPendingRef = useRef<{
    activity: PlanActivityApi;
    trackEl: HTMLElement;
    clientX: number;
  } | null>(null);
  const ghostDragRef = useRef<{
    activityId: string;
    pointerId: number;
    latest: GhostSchedulePreview;
    activated: boolean;
  } | null>(null);
  const dragRef = useRef<{
    activityId: string;
    origStart: string;
    origDue: string;
    trackLeft: number;
    trackWidth: number;
    anchorClientX: number;
    pointerId: number;
    mode: 'move' | 'resize-left' | 'resize-right';
    activated: boolean;
  } | null>(null);
  const dependencyDragRef = useRef<{
    sourceActivityId: string;
    anchorClientX: number;
    anchorClientY: number;
    pointerId: number;
    activated: boolean;
  } | null>(null);
  const rowDragRef = useRef<{
    activityId: string;
    anchorClientX: number;
    anchorClientY: number;
    pointerId: number;
    activated: boolean;
  } | null>(null);
  const pendingDragCommit = useRef<{ activityId: string; startDate: string; dueDate: string } | null>(null);
  const planBodyScrollRef = useRef<HTMLDivElement>(null);
  const planHeaderScrollRef = useRef<HTMLDivElement>(null);
  const planScrollSyncLock = useRef(false);

  const syncPlanHorizontalScroll = useCallback((source: 'body' | 'header') => {
    const body = planBodyScrollRef.current;
    const header = planHeaderScrollRef.current;
    if (!body || !header || planScrollSyncLock.current) return;
    planScrollSyncLock.current = true;
    const left = source === 'body' ? body.scrollLeft : header.scrollLeft;
    if (body.scrollLeft !== left) body.scrollLeft = left;
    if (header.scrollLeft !== left) header.scrollLeft = left;
    planScrollSyncLock.current = false;
  }, []);

  const [timelineScale, setTimelineScale] = useState<PlanToolbarScale>('month');
  const [timelineZoom, setTimelineZoom] = useState(1);
  const [leftWidth, setLeftWidth] = useState(LEFT_W);
  const [viewRangeStart, setViewRangeStart] = useState<Date | null>(null);
  const timelinePanRef = useRef<{
    pointerId: number;
    startX: number;
    startScrollLeft: number;
    source: 'header' | 'body';
  } | null>(null);

  const beginTimelinePan = useCallback(
    (source: 'header' | 'body', event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (
        target.closest(
          'button, [data-plan-bar-id], [data-plan-dependency-handle], [data-plan-tree-resizer], input, textarea, a'
        )
      ) {
        return;
      }
      const scroller = source === 'header' ? planHeaderScrollRef.current : planBodyScrollRef.current;
      if (!scroller) return;
      timelinePanRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startScrollLeft: scroller.scrollLeft,
        source,
      };
      scroller.setPointerCapture(event.pointerId);
      scroller.style.cursor = 'grabbing';
      document.body.style.cursor = 'grabbing';
    },
    []
  );

  const moveTimelinePan = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const pan = timelinePanRef.current;
      if (!pan || pan.pointerId !== event.pointerId) return;
      const scroller = pan.source === 'header' ? planHeaderScrollRef.current : planBodyScrollRef.current;
      if (!scroller) return;
      const delta = event.clientX - pan.startX;
      if (Math.abs(delta) > 2) event.preventDefault();
      scroller.scrollLeft = pan.startScrollLeft - delta;
      syncPlanHorizontalScroll(pan.source);
    },
    [syncPlanHorizontalScroll]
  );

  const endTimelinePan = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const pan = timelinePanRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;
    const scroller = pan.source === 'header' ? planHeaderScrollRef.current : planBodyScrollRef.current;
    if (scroller) {
      if (scroller.hasPointerCapture(event.pointerId)) {
        scroller.releasePointerCapture(event.pointerId);
      }
      scroller.style.cursor = pan.source === 'header' ? 'grab' : '';
    }
    document.body.style.cursor = '';
    timelinePanRef.current = null;
  }, []);

  const panTimelineWithWheel = useCallback(
    (source: 'header' | 'body', event: React.WheelEvent<HTMLDivElement>) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const scroller = source === 'header' ? planHeaderScrollRef.current : planBodyScrollRef.current;
      if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
      scroller.scrollLeft += event.deltaY;
      syncPlanHorizontalScroll(source);
      event.preventDefault();
    },
    [syncPlanHorizontalScroll]
  );

  const beginTreeResize = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      const startX = event.clientX;
      const startWidth = leftWidth;
      const move = (moveEvent: PointerEvent) => {
        setLeftWidth(Math.max(260, Math.min(560, startWidth + moveEvent.clientX - startX)));
      };
      const stop = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', stop);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', stop);
    },
    [leftWidth]
  );

  useEffect(() => {
    setViewRangeStart(null);
    setTimelineScale('month');
    setTimelineZoom(1);
    setLeftWidth(LEFT_W);
  }, [workspaceId]);

  useLayoutEffect(() => {
    if (!plan) return;
    setViewRangeStart((prev) => {
      if (prev) return prev;
      const c = initialCenterMs(plan);
      return rangeStartForScaleAndCenter('month', c);
    });
  }, [plan]);

  useEffect(() => {
    setExpanded(new Set());
  }, [plan?.activities]);

  useEffect(() => {
    setDateOverrides({});
    setDragPreview({});
    setGhostSchedulePreview(null);
    setLocalBlockEdges(plan?.blockEdges || []);
  }, [plan]);

  useEffect(
    () => () => {
      if (ghostHoverTimerRef.current !== null) {
        window.clearTimeout(ghostHoverTimerRef.current);
      }
    },
    []
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (interactionModeRef.current === 'draft-scheduling') {
        interactionModeRef.current = 'idle';
        ghostDragRef.current = null;
        suppressSelectionUntilRef.current = Date.now() + 250;
      }
      setGhostSchedulePreview(null);
      ghostHoverPendingRef.current = null;
      if (ghostHoverTimerRef.current !== null) {
        window.clearTimeout(ghostHoverTimerRef.current);
        ghostHoverTimerRef.current = null;
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const timelineStart = useMemo(() => {
    if (viewRangeStart) return viewRangeStart;
    return plan ? parseUtcYmd(plan.timelineStart) : new Date();
  }, [plan, viewRangeStart]);

  const timelineEnd = useMemo(() => {
    if (viewRangeStart && plan) return computeViewEndInclusive(timelineScale, viewRangeStart);
    return plan ? parseUtcYmd(plan.timelineEnd) : new Date();
  }, [plan, viewRangeStart, timelineScale]);

  const timelineColumns = useMemo(() => {
    if (viewRangeStart) return getToolbarTimelineColumns(timelineScale, viewRangeStart);
    if (plan) return getTimelineColumns(parseUtcYmd(plan.timelineStart), parseUtcYmd(plan.timelineEnd));
    return [];
  }, [plan, viewRangeStart, timelineScale]);

  const timelineMinW = useMemo(
    () => Math.round(getTimelineMinWidthPx(viewRangeStart ? timelineScale : 'month') * timelineZoom),
    [timelineScale, timelineZoom, viewRangeStart]
  );

  const rowMinW = useMemo(() => Math.max(ROW_MIN_W, leftWidth + timelineMinW), [leftWidth, timelineMinW]);

  const headerColumnMinW = useMemo(() => {
    if (timelineScale === 'year') return YEAR_COLUMN_MIN_PX * timelineZoom;
    if (timelineScale === 'quarter') return 100 * timelineZoom;
    return 120 * timelineZoom;
  }, [timelineScale, timelineZoom]);

  const todayPct = useMemo(() => getPositionInTimeline(new Date(), timelineStart, timelineEnd), [timelineStart, timelineEnd]);

  const base = (window as unknown as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL ?? '';

  const patchActivityDates = useCallback(
    async (activityId: string, startDate: string, dueDate: string) => {
      const token = localStorage.getItem('token');
      const r = await fetch(`${base}/api/activities/${activityId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate, dueDate }),
      });
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { message?: string; error?: string };
        throw new Error(j.message || j.error || 'Update failed');
      }
    },
    [base]
  );

  const effectiveDates = useCallback(
    (a: PlanActivityApi) => dragPreview[a.id] ?? dateOverrides[a.id] ?? { startDate: a.startDate, dueDate: a.dueDate },
    [dateOverrides, dragPreview]
  );

  const isGhostScheduleEligible = useCallback(
    (activity: PlanActivityApi) => {
      const dates = effectiveDates(activity);
      return !dates.startDate && !dates.dueDate;
    },
    [effectiveDates]
  );

  const ghostPreviewFromPointer = useCallback(
    (activity: PlanActivityApi, trackEl: HTMLElement, clientX: number): GhostSchedulePreview => {
      const rect = trackEl.getBoundingClientRect();
      const totalMs = timelineEnd.getTime() - timelineStart.getTime();
      const rawRatio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const rawDays = totalMs > 0 ? Math.round(((rawRatio * totalMs) / 86400000)) : 0;
      const snappedDays = snapDeltaDays(rawDays, timelineScale);
      const startDate = addUtcDays(timelineStart.toISOString().slice(0, 10), snappedDays);
      const dueDate = addUtcDays(startDate, GHOST_SCHEDULE_DURATION_DAYS - 1);
      const leftPct = getPositionInTimeline(parseUtcYmd(startDate), timelineStart, timelineEnd);
      const rightPct = getPositionInTimeline(parseUtcYmd(dueDate), timelineStart, timelineEnd);
      return {
        activityId: activity.id,
        startDate,
        dueDate,
        leftPct,
        widthPct: Math.max(1, rightPct - leftPct),
      };
    },
    [timelineEnd, timelineScale, timelineStart]
  );

  const clearGhostHoverTimer = useCallback(() => {
    if (ghostHoverTimerRef.current !== null) {
      window.clearTimeout(ghostHoverTimerRef.current);
      ghostHoverTimerRef.current = null;
    }
  }, []);

  const clearGhostPreviewForActivity = useCallback(
    (activityId: string) => {
      clearGhostHoverTimer();
      ghostHoverPendingRef.current = null;
      setGhostSchedulePreview((current) => (current?.activityId === activityId ? null : current));
    },
    [clearGhostHoverTimer]
  );

  const scheduleGhostPreview = useCallback(
    (activity: PlanActivityApi, trackEl: HTMLElement, clientX: number) => {
      if (!isGhostScheduleEligible(activity)) {
        clearGhostPreviewForActivity(activity.id);
        return;
      }
      if (interactionModeRef.current !== 'idle') return;

      const previousPending = ghostHoverPendingRef.current;
      if (previousPending && previousPending.activity.id !== activity.id) {
        clearGhostHoverTimer();
      }
      ghostHoverPendingRef.current = { activity, trackEl, clientX };
      setGhostSchedulePreview((current) => {
        if (current && current.activityId === activity.id) {
          return ghostPreviewFromPointer(activity, trackEl, clientX);
        }
        return current?.activityId === activity.id ? current : null;
      });

      if (ghostHoverTimerRef.current !== null) return;
      ghostHoverTimerRef.current = window.setTimeout(() => {
        ghostHoverTimerRef.current = null;
        const pending = ghostHoverPendingRef.current;
        if (!pending || interactionModeRef.current !== 'idle' || !isGhostScheduleEligible(pending.activity)) return;
        setGhostSchedulePreview(ghostPreviewFromPointer(pending.activity, pending.trackEl, pending.clientX));
      }, GHOST_SCHEDULE_HOVER_DELAY_MS);
    },
    [clearGhostPreviewForActivity, ghostPreviewFromPointer, isGhostScheduleEligible]
  );

  const commitGhostSchedule = useCallback(
    async (preview: GhostSchedulePreview) => {
      try {
        await patchActivityDates(preview.activityId, preview.startDate, preview.dueDate);
        setDateOverrides((prev) => ({
          ...prev,
          [preview.activityId]: { startDate: preview.startDate, dueDate: preview.dueDate },
        }));
        setGhostSchedulePreview(null);
        showToast({ variant: 'green', message: 'Activity scheduled', icon: { name: 'CalendarDays' } });
      } catch {
        setGhostSchedulePreview(null);
        showToast({ variant: 'red', message: 'Schedule update failed' });
        await reload();
      }
    },
    [patchActivityDates, reload]
  );

  const dependencyWarningEdgeKeys = useMemo(() => {
    if (!plan) return new Set<string>();
    return new Set(
      localBlockEdges
        .filter((edge) => {
          const source = findPlanActivity(plan.activities, edge.sourceActivityId);
          const target = findPlanActivity(plan.activities, edge.targetActivityId);
          if (!source || !target) return false;
          const sourceDates = effectiveDates(source);
          const targetDates = effectiveDates(target);
          return getDependencyOverlapDays({ dueDate: sourceDates.dueDate }, { startDate: targetDates.startDate }) > 0;
        })
        .map((edge) => `${edge.sourceActivityId}-${edge.targetActivityId}`)
    );
  }, [effectiveDates, localBlockEdges, plan]);

  const reorderPlanActivity = useCallback(
    async (draggedId: string, targetId: string, mode: PlanDropMode) => {
      if (!workspaceId) return;
      const token = localStorage.getItem('token');
      const r = await fetch(`${base}/api/activities/reorder-tree`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, draggedId, targetId, mode }),
      });
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { message?: string; error?: string };
        throw new Error(j.message || j.error || 'Move failed');
      }
    },
    [base, workspaceId]
  );

  const guardedSelectActivity = useCallback((activityId: string) => {
    if (interactionModeRef.current !== 'idle' && interactionModeRef.current !== 'selecting') return;
    if (Date.now() < suppressSelectionUntilRef.current) return;
    setSelectedId(activityId);
  }, []);

  const barDims = useCallback(
    (a: PlanActivityApi) => {
      const { startDate, dueDate } = effectiveDates(a);
      if (!startDate || !dueDate) return null;
      const left = getPositionInTimeline(parseUtcYmd(startDate), timelineStart, timelineEnd);
      const right = getPositionInTimeline(parseUtcYmd(dueDate), timelineStart, timelineEnd);
      const width = Math.max(0.5, right - left);
      return { leftPct: left, widthPct: width };
    },
    [effectiveDates, timelineStart, timelineEnd]
  );

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [milestoneEditingId, setMilestoneEditingId] = useState<string | null>(null);
  const [releaseEditingId, setReleaseEditingId] = useState<string | null>(null);
  const [milestoneForm, setMilestoneForm] = useState({
    name: '',
    description: '',
    targetDate: '',
    lineColor: DEFAULT_PLAN_MARKER_FORM_LINE,
  });
  const [releaseForm, setReleaseForm] = useState({
    name: '',
    description: '',
    startDate: '',
    releaseDate: '',
    driverUserId: '',
    lineColor: DEFAULT_PLAN_MARKER_FORM_LINE,
  });
  const [formErr, setFormErr] = useState<string | null>(null);
  const [driverOptions, setDriverOptions] = useState<Array<{ userId: string; label: string }>>([]);
  const [deleteDialog, setDeleteDialog] = useState<null | { kind: 'milestone' | 'release'; id: string; itemLabel: string }>(
    null
  );
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (!workspaceId || (!milestoneOpen && !releaseOpen)) return;
    let cancelled = false;
    void (async () => {
      try {
        const token = localStorage.getItem('token');
        const r = await fetch(`${base}/api/workspaces/${workspaceId}/members`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!r.ok || cancelled) return;
        const data = (await r.json()) as {
          owner: { userId: string; email: string; fullName: string | null };
          managers: Array<{ userId: string; email: string; fullName: string | null }>;
          members: Array<{ userId: string; email: string; fullName: string | null }>;
        };
        const opts: Array<{ userId: string; label: string }> = [];
        const seen = new Set<string>();
        const add = (userId: string, email: string, fullName: string | null, role: string) => {
          if (seen.has(userId)) return;
          seen.add(userId);
          opts.push({ userId, label: `${fullName?.trim() || email} (${role})` });
        };
        add(data.owner.userId, data.owner.email, data.owner.fullName, 'Owner');
        data.managers.forEach((m) => add(m.userId, m.email, m.fullName, 'Manager'));
        data.members.forEach((m) => add(m.userId, m.email, m.fullName, 'Member'));
        if (!cancelled) setDriverOptions(opts);
      } catch {
        /* ignore — driver list optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workspaceId, milestoneOpen, releaseOpen, base]);

  const canConfigure = capabilities?.canConfigureWorkspace === true;

  const openMilestoneEditor = useCallback(
    (m: PlanMilestoneApi) => {
      if (!canConfigure) return;
      setFormErr(null);
      setMilestoneEditingId(m.id);
      setMilestoneForm({
        name: m.name,
        description: m.description ?? '',
        targetDate: m.targetDate,
        lineColor: m.lineColor || PLAN_MARKER_DEFAULT_LINE_COLOR,
      });
      setMilestoneOpen(true);
    },
    [canConfigure]
  );

  const openReleaseEditor = useCallback(
    (r: PlanReleaseApi) => {
      if (!canConfigure) return;
      setFormErr(null);
      setReleaseEditingId(r.id);
      setReleaseForm({
        name: r.name,
        description: r.description ?? '',
        startDate: r.startDate,
        releaseDate: r.releaseDate,
        driverUserId: r.driver?.id ?? '',
        lineColor: r.lineColor || PLAN_MARKER_DEFAULT_LINE_COLOR,
      });
      setReleaseOpen(true);
    },
    [canConfigure]
  );

  const onBarPointerDown = (e: React.PointerEvent, a: PlanActivityApi, mode: 'move' | 'resize-left' | 'resize-right' = 'move') => {
    const eff = effectiveDates(a);
    if (!eff.startDate || !eff.dueDate) return;
    if (interactionModeRef.current !== 'idle') return;
    e.stopPropagation();
    e.preventDefault();
    const barEl = e.currentTarget as HTMLElement;
    const track = barEl.closest('[data-plan-track]') as HTMLElement;
    const rect = track.getBoundingClientRect();
    interactionModeRef.current =
      mode === 'move' ? 'selecting' : mode === 'resize-left' ? 'resizing-left' : 'resizing-right';
    const d = {
      activityId: a.id,
      origStart: eff.startDate,
      origDue: eff.dueDate,
      trackLeft: rect.left,
      trackWidth: Math.max(1, rect.width),
      anchorClientX: e.clientX,
      pointerId: e.pointerId,
      mode,
      activated: false,
    };
    dragRef.current = d;
    pendingDragCommit.current = { activityId: a.id, startDate: eff.startDate, dueDate: eff.dueDate };
    try {
      barEl.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }

    const move = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      const deltaPx = ev.clientX - cur.anchorClientX;
      const threshold = cur.mode === 'move' ? PLAN_BAR_MOVE_THRESHOLD_PX : PLAN_BAR_RESIZE_THRESHOLD_PX;
      if (!cur.activated && Math.abs(deltaPx) < threshold) return;
      if (!cur.activated) {
        cur.activated = true;
        interactionModeRef.current =
          cur.mode === 'move' ? 'moving-bar' : cur.mode === 'resize-left' ? 'resizing-left' : 'resizing-right';
      }
      const totalMs = timelineEnd.getTime() - timelineStart.getTime();
      if (totalMs <= 0) return;
      const deltaMs = (deltaPx / cur.trackWidth) * totalMs;
      const deltaDays = snapDeltaDays(Math.round(deltaMs / 86400000), timelineScale);
      const ns = cur.mode === 'resize-right' ? cur.origStart : addUtcDays(cur.origStart, deltaDays);
      const nd = cur.mode === 'resize-left' ? cur.origDue : addUtcDays(cur.origDue, deltaDays);
      if (ymdDiffDays(ns, nd) < 0) return;
      pendingDragCommit.current = { activityId: cur.activityId, startDate: ns, dueDate: nd };
      setDragPreview((prev) => ({ ...prev, [cur.activityId]: { startDate: ns, dueDate: nd } }));
    };

    const end = async (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      dragRef.current = null;
      try {
        barEl.releasePointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
      const pending = pendingDragCommit.current;
      pendingDragCommit.current = null;
      interactionModeRef.current = 'idle';
      if (ev.type === 'pointercancel') {
        setDragPreview((prev) => {
          const n = { ...prev };
          delete n[cur.activityId];
          return n;
        });
        return;
      }
      if (!pending) return;
      if (!cur.activated) {
        guardedSelectActivity(cur.activityId);
        return;
      }
      suppressSelectionUntilRef.current = Date.now() + 250;
      if (pending.startDate === cur.origStart && pending.dueDate === cur.origDue) {
        setDragPreview((prev) => {
          const n = { ...prev };
          delete n[cur.activityId];
          return n;
        });
        return;
      }
      try {
        await patchActivityDates(pending.activityId, pending.startDate, pending.dueDate);
        setDateOverrides((prev) => ({
          ...prev,
          [pending.activityId]: { startDate: pending.startDate, dueDate: pending.dueDate },
        }));
        setDragPreview((prev) => {
          const n = { ...prev };
          delete n[cur.activityId];
          return n;
        });
        showToast({ variant: 'green', message: 'Timeline dates updated', icon: { name: 'CalendarDays' } });
      } catch {
        setDragPreview((prev) => {
          const n = { ...prev };
          delete n[cur.activityId];
          return n;
        });
        showToast({ variant: 'red', message: 'Date update failed' });
        await reload();
      }
    };

    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  };

  const onDependencyHandlePointerDown = (e: React.PointerEvent, activity: PlanActivityApi) => {
    if (interactionModeRef.current !== 'idle') return;
    e.stopPropagation();
    e.preventDefault();
    const handleEl = e.currentTarget as HTMLElement;
    interactionModeRef.current = 'creating-dependency';
    dependencyDragRef.current = {
      sourceActivityId: activity.id,
      anchorClientX: e.clientX,
      anchorClientY: e.clientY,
      pointerId: e.pointerId,
      activated: false,
    };
    const canvasPoint = (ev: PointerEvent) => {
      const body = planBodyScrollRef.current;
      if (!body) return { x: ev.clientX, y: ev.clientY };
      const rect = body.getBoundingClientRect();
      return {
        x: ev.clientX - rect.left + body.scrollLeft,
        y: ev.clientY - rect.top + body.scrollTop,
      };
    };
    const previewFromPointer = (ev: PointerEvent): PlanDependencyPreview => {
      const point = canvasPoint(ev);
      const targetEl = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-plan-bar-id]') as HTMLElement | null;
      const targetId = targetEl?.dataset.planBarId || null;
      const valid =
        Boolean(targetId) &&
        targetId !== activity.id &&
        !localBlockEdges.some((edge) => edge.sourceActivityId === activity.id && edge.targetActivityId === targetId);
      return { sourceActivityId: activity.id, pointerX: point.x, pointerY: point.y, valid };
    };
    try {
      handleEl.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }

    const move = (ev: PointerEvent) => {
      const cur = dependencyDragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      const dx = ev.clientX - cur.anchorClientX;
      const dy = ev.clientY - cur.anchorClientY;
      if (!cur.activated) {
        if (Math.hypot(dx, dy) < PLAN_DEPENDENCY_THRESHOLD_PX) return;
        cur.activated = true;
      }
      setDependencyPreview(previewFromPointer(ev));
    };

    const end = async (ev: PointerEvent) => {
      const cur = dependencyDragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      dependencyDragRef.current = null;
      interactionModeRef.current = 'idle';
      setDependencyPreview(null);
      suppressSelectionUntilRef.current = Date.now() + 250;
      try {
        handleEl.releasePointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
      if (!cur.activated || ev.type === 'pointercancel') return;

      const targetEl = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-plan-bar-id]') as HTMLElement | null;
      const targetId = targetEl?.dataset.planBarId || null;
      if (!targetId) {
        showToast({ variant: 'yellow', message: 'Drop on another scheduled bar to create a dependency' });
        return;
      }
      if (targetId === cur.sourceActivityId) {
        showToast({ variant: 'yellow', message: 'An activity cannot depend on itself' });
        return;
      }
      if (localBlockEdges.some((edge) => edge.sourceActivityId === cur.sourceActivityId && edge.targetActivityId === targetId)) {
        showToast({ variant: 'yellow', message: 'Dependency already exists' });
        return;
      }

      try {
        const result = await createRelationship({
          sourceId: cur.sourceActivityId,
          targetId,
          targetType: 'ACTIVITY',
          relationshipType: 'BLOCKS',
          metadata: { required_status: ['DONE'] },
        });
        setLocalBlockEdges((prev) => [
          ...prev,
          {
            relationshipId: result.relationship.id,
            sourceActivityId: cur.sourceActivityId,
            targetActivityId: targetId,
          },
        ]);
        showToast({ variant: 'blue', message: 'Dependency added', icon: { name: 'Link2' } });
      } catch (err) {
        showToast({ variant: 'red', message: err instanceof Error ? err.message : 'Dependency rejected' });
      }
    };

    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  };

  const onGhostTrackPointerMove = (e: React.PointerEvent, activity: PlanActivityApi) => {
    const trackEl = e.currentTarget as HTMLElement;
    scheduleGhostPreview(activity, trackEl, e.clientX);
  };

  const onGhostTrackPointerLeave = (activity: PlanActivityApi) => {
    if (ghostDragRef.current?.activityId === activity.id && interactionModeRef.current === 'draft-scheduling') return;
    clearGhostPreviewForActivity(activity.id);
  };

  const onGhostTrackPointerDown = (e: React.PointerEvent, activity: PlanActivityApi) => {
    if (e.button !== 0 || interactionModeRef.current !== 'idle' || !isGhostScheduleEligible(activity)) return;
    e.stopPropagation();
    e.preventDefault();

    const trackEl = e.currentTarget as HTMLElement;
    clearGhostHoverTimer();
    ghostHoverPendingRef.current = null;
    const initial = ghostSchedulePreview?.activityId === activity.id
      ? ghostSchedulePreview
      : ghostPreviewFromPointer(activity, trackEl, e.clientX);

    interactionModeRef.current = 'draft-scheduling';
    suppressSelectionUntilRef.current = Date.now() + 250;
    setGhostSchedulePreview(initial);
    ghostDragRef.current = {
      activityId: activity.id,
      pointerId: e.pointerId,
      latest: initial,
      activated: false,
    };

    try {
      trackEl.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }

    const move = (ev: PointerEvent) => {
      const cur = ghostDragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      if (!cur.activated && Math.abs(ev.clientX - e.clientX) < PLAN_BAR_MOVE_THRESHOLD_PX) return;
      cur.activated = true;
      const next = ghostPreviewFromPointer(activity, trackEl, ev.clientX);
      cur.latest = next;
      setGhostSchedulePreview(next);
    };

    const end = async (ev: PointerEvent) => {
      const cur = ghostDragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      ghostDragRef.current = null;
      interactionModeRef.current = 'idle';
      suppressSelectionUntilRef.current = Date.now() + 250;
      try {
        trackEl.releasePointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
      if (ev.type === 'pointercancel') {
        setGhostSchedulePreview(null);
        return;
      }
      await commitGhostSchedule(cur.latest);
    };

    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  };

  const onRowPointerDown = (e: React.PointerEvent, activity: PlanActivityApi) => {
    if (e.button !== 0 || interactionModeRef.current !== 'idle') return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, textarea, select, [data-plan-bar-id], [data-plan-dependency-handle], [data-plan-track]')) return;
    interactionModeRef.current = 'selecting';
    rowDragRef.current = {
      activityId: activity.id,
      anchorClientX: e.clientX,
      anchorClientY: e.clientY,
      pointerId: e.pointerId,
      activated: false,
    };
    const rowEl = e.currentTarget as HTMLElement;
    try {
      rowEl.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }

    const planFromPointer = (ev: PointerEvent): RowDropPreview => {
      const targetEl = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-plan-row-id]') as HTMLElement | null;
      const targetId = targetEl?.dataset.planRowId || null;
      const draggedId = rowDragRef.current?.activityId;
      if (!targetEl || !targetId || !draggedId || targetId === draggedId) return null;
      const rect = targetEl.getBoundingClientRect();
      const yPct = (ev.clientY - rect.top) / Math.max(1, rect.height);
      const mode: PlanDropMode = yPct < 0.3 ? 'before' : yPct > 0.7 ? 'after' : 'inside';
      return { draggedId, targetId, mode };
    };

    const move = (ev: PointerEvent) => {
      const cur = rowDragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      const dx = ev.clientX - cur.anchorClientX;
      const dy = ev.clientY - cur.anchorClientY;
      if (!cur.activated && Math.hypot(dx, dy) < PLAN_ROW_DND_THRESHOLD_PX) return;
      if (!cur.activated) {
        cur.activated = true;
        interactionModeRef.current = 'dragging-row';
      }
      setRowDropPreview(planFromPointer(ev));
    };

    const end = async (ev: PointerEvent) => {
      const cur = rowDragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      rowDragRef.current = null;
      interactionModeRef.current = 'idle';
      setRowDropPreview(null);
      try {
        rowEl.releasePointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
      if (ev.type === 'pointercancel') return;
      if (!cur.activated) {
        guardedSelectActivity(cur.activityId);
        return;
      }
      suppressSelectionUntilRef.current = Date.now() + 250;
      const drop = planFromPointer(ev);
      if (!drop || !plan) return;
      const dragged = findPlanActivity(plan.activities, drop.draggedId);
      if (dragged && drop.mode === 'inside' && isPlanActivityDescendant(dragged, drop.targetId)) {
        showToast({ variant: 'yellow', message: 'Cannot move an activity under its own descendant' });
        return;
      }
      try {
        await reorderPlanActivity(drop.draggedId, drop.targetId, drop.mode);
        showToast({ variant: 'blue', message: drop.mode === 'inside' ? 'Activity moved under parent' : 'Activity reordered', icon: { name: 'ListTree' } });
        await reload();
      } catch (err) {
        showToast({ variant: 'red', message: err instanceof Error ? err.message : 'Activity move rejected' });
      }
    };

    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  };

  const { activityRows, visibleRowMeta } = useMemo(() => {
    const rows: ReactNode[] = [];
    const meta = new Map<string, { rowIndex: number; dims: { leftPct: number; widthPct: number } | null }>();
    if (!plan) return { activityRows: rows, visibleRowMeta: meta };

    let rowIndex = 0;

    function renderRows(activity: PlanActivityApi, level: number): ReactNode[] {
      const nestedRows: ReactNode[] = [];
      const hasChildren = Boolean(activity.children?.length);
      const isExp = expanded.has(activity.id);
      const dims = barDims(activity);
      const cat = normalizeStatusCategory(activity.statusCategory);
      const barFill = STATUS_CATEGORY_BAR_FILL[cat];
      const innerPct = activity.innerProgressPct;
      const dropPreview = rowDropPreview?.targetId === activity.id ? rowDropPreview : null;
      const isBarInteractionTarget = hoveredBarId === activity.id || selectedId === activity.id;
      const ghostPreview = ghostSchedulePreview?.activityId === activity.id ? ghostSchedulePreview : null;

      meta.set(activity.id, { rowIndex, dims });
      rowIndex += 1;

      nestedRows.push(
        <div
          key={activity.id}
          data-plan-row-id={activity.id}
          role="button"
          tabIndex={0}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              guardedSelectActivity(activity.id);
            }
          }}
          onPointerDown={(ev) => onRowPointerDown(ev, activity)}
          onClick={(ev) => {
            if ((ev.target as HTMLElement).closest('[data-plan-track]')) return;
            guardedSelectActivity(activity.id);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            minWidth: rowMinW,
            borderBottom: '1px solid #EAECF0',
            cursor: 'pointer',
            background: selectedId === activity.id ? '#F2F4F7' : undefined,
            outline:
              dropPreview?.mode === 'inside'
                ? '2px solid #1570EF'
                : dropPreview
                  ? '1px solid transparent'
                  : undefined,
            boxShadow:
              dropPreview?.mode === 'before'
                ? 'inset 0 3px 0 #1570EF'
                : dropPreview?.mode === 'after'
                  ? 'inset 0 -3px 0 #1570EF'
                  : undefined,
          }}
          onMouseEnter={(ev) => {
            if (selectedId !== activity.id) {
              const row = ev.currentTarget as HTMLDivElement;
              row.style.background = '#F9FAFB';
              const left = row.firstElementChild as HTMLElement | null;
              if (left) left.style.background = '#F9FAFB';
            }
          }}
          onMouseLeave={(ev) => {
            if (selectedId !== activity.id) {
              const row = ev.currentTarget as HTMLDivElement;
              row.style.background = '';
              const left = row.firstElementChild as HTMLElement | null;
              if (left) left.style.background = '#FFFFFF';
            }
          }}
        >
          <div
            style={{
              ...planLeftStickyCell(selectedId === activity.id ? '#F2F4F7' : '#FFFFFF', leftWidth),
              padding: '4px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, paddingLeft: level * 20 }}>
              {hasChildren ? (
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    toggle(activity.id);
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    padding: 2,
                    borderRadius: 4,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {isExp ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>
              ) : (
                <div style={{ width: 20, flexShrink: 0 }} />
              )}
              <TypeIcon icon={activity.activityTypeIcon} color={activity.activityTypeColor} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span
                    role="presentation"
                    onClick={(ev) => ev.stopPropagation()}
                    style={{ fontSize: 12, fontFamily: 'monospace', color: '#1570EF', fontWeight: 700 }}
                  >
                    {activity.key}
                  </span>
                  <span role="presentation" onClick={(ev) => ev.stopPropagation()}>
                    <PlanStatusChip statusCategory={activity.statusCategory} />
                  </span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#101828', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activity.summary}
                </div>
              </div>
            </div>
          </div>
          <div
            data-plan-track
            style={{
              flex: 1,
              padding: '2px 12px',
              position: 'relative',
              minWidth: timelineMinW,
              minHeight: 48,
              cursor: isGhostScheduleEligible(activity) ? undefined : 'grab',
            }}
          >
            <div
              style={{
                position: 'relative',
                height: 48,
                width: '100%',
                cursor: isGhostScheduleEligible(activity) ? undefined : 'grab',
              }}
              onPointerEnter={(ev) => onGhostTrackPointerMove(ev, activity)}
              onPointerMove={(ev) => onGhostTrackPointerMove(ev, activity)}
              onPointerLeave={() => onGhostTrackPointerLeave(activity)}
              onPointerDown={(ev) => onGhostTrackPointerDown(ev, activity)}
              onClick={(ev) => {
                ev.stopPropagation();
              }}
            >
              {timelineColumns.map((_, idx) =>
                idx === 0 ? null : (
                  <div
                    key={`g-${activity.id}-${idx}`}
                    style={{
                      position: 'absolute',
                      top: 0,
                      height: 48,
                      width: 1,
                      background: 'rgba(16, 24, 40, 0.08)',
                      left: `${(idx / Math.max(timelineColumns.length, 1)) * 100}%`,
                    }}
                  />
                ),
              )}
              {!dims && ghostPreview ? (
                <>
                  <div
                    role="presentation"
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: 2,
                      left: `${ghostPreview.leftPct}%`,
                      width: `${ghostPreview.widthPct}%`,
                      height: hasChildren ? 32 : 24,
                      borderRadius: 6,
                      background: barFill,
                      border: '1px dashed rgba(16, 24, 40, 0.35)',
                      opacity: 0.25,
                      pointerEvents: 'none',
                      zIndex: 4,
                    }}
                  />
                  <div
                    role="tooltip"
                    style={{
                      position: 'absolute',
                      top: -52,
                      left: `${Math.min(96, Math.max(4, ghostPreview.leftPct + ghostPreview.widthPct / 2))}%`,
                      transform: 'translateX(-50%)',
                      display: 'grid',
                      gap: 2,
                      padding: '6px 8px',
                      borderRadius: 8,
                      background: '#101828',
                      color: '#FFFFFF',
                      fontSize: 11,
                      fontWeight: 700,
                      lineHeight: 1.25,
                      boxShadow: '0 8px 20px rgba(16, 24, 40, 0.18)',
                      pointerEvents: 'none',
                      zIndex: 8,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span>{formatGhostScheduleDate(ghostPreview.startDate)}</span>
                    <span style={{ color: '#D0D5DD', fontWeight: 600 }}>{GHOST_SCHEDULE_DURATION_DAYS} days</span>
                    <span>{formatGhostScheduleDate(ghostPreview.dueDate)}</span>
                  </div>
                </>
              ) : null}
              {dims ? (
                <div
                  role="presentation"
                  data-plan-bar-id={activity.id}
                  onPointerDown={(ev) => onBarPointerDown(ev, activity)}
                  onMouseEnter={() => setHoveredBarId(activity.id)}
                  onMouseLeave={() => {
                    if (interactionModeRef.current === 'creating-dependency') return;
                    setHoveredBarId((current) => (current === activity.id ? null : current));
                  }}
                  style={{
                    position: 'absolute',
                    top: 2,
                    left: `${dims.leftPct}%`,
                    width: `${dims.widthPct}%`,
                    height: hasChildren ? 32 : 24,
                    borderRadius: 6,
                    boxShadow: '0 1px 2px rgba(16,24,40,0.08)',
                    zIndex: 5,
                    overflow: 'visible',
                    touchAction: 'none',
                    cursor: 'grab',
                  }}
                >
                  <div style={{ position: 'absolute', inset: 0, background: '#E4E7EC', borderRadius: 6, overflow: 'hidden' }}>
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: `${innerPct}%`,
                        background: barFill,
                        borderRadius: 6,
                        display: 'flex',
                        alignItems: 'center',
                        paddingLeft: 8,
                      }}
                    >
                      {dims.widthPct > 8 && innerPct > 12 ? (
                        <span style={{ fontSize: 11, fontWeight: 800, color: '#fff', textShadow: '0 1px 1px rgba(0,0,0,0.25)' }}>{innerPct}%</span>
                      ) : null}
                    </div>
                  </div>
                  <div
                    role="presentation"
                    title="Resize start"
                    onPointerDown={(ev) => onBarPointerDown(ev, activity, 'resize-left')}
                    style={{
                      position: 'absolute',
                      top: -2,
                      left: -3,
                      width: 8,
                      height: hasChildren ? 36 : 28,
                      borderRadius: 4,
                      cursor: 'ew-resize',
                      background: isBarInteractionTarget ? 'rgba(21,112,239,0.2)' : 'transparent',
                    }}
                  />
                  <div
                    role="presentation"
                    title="Resize end"
                    onPointerDown={(ev) => onBarPointerDown(ev, activity, 'resize-right')}
                    style={{
                      position: 'absolute',
                      top: -2,
                      right: -3,
                      width: 8,
                      height: hasChildren ? 36 : 28,
                      borderRadius: 4,
                      cursor: 'ew-resize',
                      background: isBarInteractionTarget ? 'rgba(21,112,239,0.2)' : 'transparent',
                    }}
                  />
                  {isBarInteractionTarget ? (
                    <button
                      type="button"
                      data-plan-dependency-handle
                      title="Create dependency"
                      onPointerDown={(ev) => onDependencyHandlePointerDown(ev, activity)}
                      style={{
                        position: 'absolute',
                        top: '50%',
                        right: -13,
                        width: 14,
                        height: 14,
                        transform: 'translateY(-50%)',
                        borderRadius: 999,
                        border: '2px solid #1570EF',
                        background: '#FFFFFF',
                        boxShadow: '0 1px 2px rgba(16,24,40,0.16)',
                        cursor: 'crosshair',
                        padding: 0,
                        zIndex: 7,
                      }}
                    />
                  ) : null}
                </div>
              ) : null}
              <div style={{ position: 'absolute', top: 37, left: 0, fontSize: 10, color: '#667085', display: 'flex', gap: 8, zIndex: 3 }}>
                <span style={{ fontWeight: 600 }}>{activity.assigneeLabel}</span>
                {effectiveDates(activity).startDate && effectiveDates(activity).dueDate ? (
                  <>
                    <span>•</span>
                    <span>{formatDateRangeYmd(effectiveDates(activity).startDate!, effectiveDates(activity).dueDate!)}</span>
                  </>
                ) : (
                  <>
                    <span>•</span>
                    <span>No schedule</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      );

      if (hasChildren && isExp && activity.children) {
        activity.children.forEach((child) => {
          nestedRows.push(...renderRows(child, level + 1));
        });
      }
      return nestedRows;
    }

    return {
      activityRows: plan.activities.flatMap((activity) => renderRows(activity, 0)),
      visibleRowMeta: meta,
    };
  }, [
    plan,
    expanded,
    barDims,
    rowMinW,
    selectedId,
    hoveredBarId,
    rowDropPreview,
    ghostSchedulePreview,
    timelineColumns,
    timelineMinW,
    leftWidth,
    effectiveDates,
    toggle,
    guardedSelectActivity,
    onBarPointerDown,
    onDependencyHandlePointerDown,
    onGhostTrackPointerDown,
    onGhostTrackPointerLeave,
    onGhostTrackPointerMove,
    onRowPointerDown,
    isGhostScheduleEligible,
  ]);

  const markerElements = useMemo(() => {
    if (!plan) return { header: [] as ReactNode[], grid: [] as ReactNode[] };

    const dashedBg = (stroke: string) =>
      `repeating-linear-gradient(to bottom, ${stroke} 0px, ${stroke} 5px, transparent 5px, transparent 10px)`;

    const header = [
      ...plan.milestones.map((m) => {
        const pos = getPositionInTimeline(parseUtcYmd(m.targetDate), timelineStart, timelineEnd);
        const stroke = m.lineColor || PLAN_MARKER_DEFAULT_LINE_COLOR;
        const title = `${m.name} — ${m.targetDate}`;
        return (
          <div
            key={`mh-${m.id}`}
            style={{
              position: 'absolute',
              left: `${pos}%`,
              top: 0,
              bottom: 0,
              zIndex: 2,
              transform: 'translateX(-50%)',
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              maxWidth: 220,
              pointerEvents: 'none',
            }}
          >
            <button
              type="button"
              title={title}
              disabled={!canConfigure}
              onClick={(e) => {
                e.stopPropagation();
                openMilestoneEditor(m);
              }}
              style={{
                position: 'relative',
                flexShrink: 0,
                width: 32,
                height: '100%',
                margin: 0,
                padding: 0,
                border: 'none',
                background: 'transparent',
                cursor: canConfigure ? 'pointer' : 'default',
                pointerEvents: 'auto',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 0,
                  bottom: 0,
                  width: 2,
                  transform: 'translateX(-50%)',
                  backgroundImage: dashedBg(stroke),
                }}
              />
              <span
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  width: 14,
                  height: 14,
                  transform: 'translate(-50%, -50%) rotate(45deg)',
                  border: `2px solid ${stroke}`,
                  background: 'var(--ng-surface-panel, #fff)',
                  boxSizing: 'border-box',
                }}
              />
            </button>
            <span style={markerNameHeaderStyle} title={m.name}>
              {m.name}
            </span>
          </div>
        );
      }),
      ...plan.releases.map((r) => {
        const pos = getPositionInTimeline(parseUtcYmd(r.releaseDate), timelineStart, timelineEnd);
        const stroke = r.lineColor || PLAN_MARKER_DEFAULT_LINE_COLOR;
        const drv = r.driver ? ` · Driver: ${r.driver.fullName?.trim() || r.driver.email}` : '';
        const title = `${r.name} — ${r.startDate} → ${r.releaseDate}${drv}`;
        return (
          <div
            key={`rh-${r.id}`}
            style={{
              position: 'absolute',
              left: `${pos}%`,
              top: 0,
              bottom: 0,
              zIndex: 2,
              transform: 'translateX(-50%)',
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              maxWidth: 220,
              pointerEvents: 'none',
            }}
          >
            <button
              type="button"
              title={title}
              disabled={!canConfigure}
              onClick={(e) => {
                e.stopPropagation();
                openReleaseEditor(r);
              }}
              style={{
                position: 'relative',
                flexShrink: 0,
                width: 32,
                height: '100%',
                margin: 0,
                padding: 0,
                border: 'none',
                background: 'transparent',
                cursor: canConfigure ? 'pointer' : 'default',
                pointerEvents: 'auto',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 0,
                  bottom: 0,
                  width: 2,
                  transform: 'translateX(-50%)',
                  backgroundImage: dashedBg(stroke),
                }}
              />
              <span
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  width: 14,
                  height: 14,
                  transform: 'translate(-50%, -50%)',
                  borderRadius: 999,
                  border: `2px solid ${stroke}`,
                  background: 'var(--ng-surface-panel, #fff)',
                  boxSizing: 'border-box',
                }}
              />
            </button>
            <span style={markerNameHeaderStyle} title={r.name}>
              {r.name}
            </span>
          </div>
        );
      }),
    ];

    const gridLine = (stroke: string) => ({
      width: 2,
      height: '100%' as const,
      backgroundImage: dashedBg(stroke),
    });

    const grid = [
      ...plan.milestones.map((m) => {
        const pos = getPositionInTimeline(parseUtcYmd(m.targetDate), timelineStart, timelineEnd);
        const stroke = m.lineColor || PLAN_MARKER_DEFAULT_LINE_COLOR;
        const title = `${m.name} — ${m.targetDate}`;
        const inner = <div style={gridLine(stroke)} />;
        return canConfigure ? (
          <div
            key={`mg-${m.id}`}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: timelineXCalc(pos, leftWidth),
              transform: 'translateX(-50%)',
              zIndex: 2,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 4,
              pointerEvents: 'none',
              paddingTop: 4,
            }}
          >
            <button
              type="button"
              title={title}
              onClick={(e) => {
                e.stopPropagation();
                openMilestoneEditor(m);
              }}
              style={{
                alignSelf: 'stretch',
                width: 22,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'stretch',
                pointerEvents: 'auto',
                cursor: 'pointer',
                background: 'transparent',
                border: 'none',
                padding: 0,
              }}
            >
              {inner}
            </button>
            <span style={markerNameGridStyle} title={m.name}>
              {m.name}
            </span>
          </div>
        ) : (
          <div
            key={`mg-${m.id}`}
            title={title}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: timelineXCalc(pos, leftWidth),
              transform: 'translateX(-50%)',
              zIndex: 2,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 4,
              pointerEvents: 'none',
              paddingTop: 4,
            }}
          >
            <div style={{ width: 2, display: 'flex', justifyContent: 'center', alignSelf: 'stretch', pointerEvents: 'none' }}>{inner}</div>
            <span style={markerNameGridStyle}>{m.name}</span>
          </div>
        );
      }),
      ...plan.releases.map((r) => {
        const pos = getPositionInTimeline(parseUtcYmd(r.releaseDate), timelineStart, timelineEnd);
        const stroke = r.lineColor || PLAN_MARKER_DEFAULT_LINE_COLOR;
        const drv = r.driver ? ` · Driver: ${r.driver.fullName?.trim() || r.driver.email}` : '';
        const title = `${r.name} — release ${r.releaseDate} (starts ${r.startDate})${drv}`;
        const inner = <div style={gridLine(stroke)} />;
        return canConfigure ? (
          <div
            key={`rg-${r.id}`}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: timelineXCalc(pos, leftWidth),
              transform: 'translateX(-50%)',
              zIndex: 2,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 4,
              pointerEvents: 'none',
              paddingTop: 4,
            }}
          >
            <button
              type="button"
              title={title}
              onClick={(e) => {
                e.stopPropagation();
                openReleaseEditor(r);
              }}
              style={{
                alignSelf: 'stretch',
                width: 22,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'stretch',
                pointerEvents: 'auto',
                cursor: 'pointer',
                background: 'transparent',
                border: 'none',
                padding: 0,
              }}
            >
              {inner}
            </button>
            <span style={markerNameGridStyle} title={r.name}>
              {r.name}
            </span>
          </div>
        ) : (
          <div
            key={`rg-${r.id}`}
            title={title}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: timelineXCalc(pos, leftWidth),
              transform: 'translateX(-50%)',
              zIndex: 2,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 4,
              pointerEvents: 'none',
              paddingTop: 4,
            }}
          >
            <div style={{ width: 2, display: 'flex', justifyContent: 'center', alignSelf: 'stretch', pointerEvents: 'none' }}>{inner}</div>
            <span style={markerNameGridStyle}>{r.name}</span>
          </div>
        );
      }),
    ];

    return { header, grid };
  }, [plan, timelineStart, timelineEnd, canConfigure, leftWidth, openMilestoneEditor, openReleaseEditor]);

  const dependencyOverlayHeight = activityRows.length * PLAN_ROW_HEIGHT;
  const dependencyTimelineWidth = rowMinW - leftWidth;

  const kpis = plan?.kpis;

  const runMarkerDelete = useCallback(async () => {
    if (!deleteDialog) return;
    setDeleteLoading(true);
    try {
      if (deleteDialog.kind === 'milestone') await deleteMilestone(deleteDialog.id);
      else await deleteRelease(deleteDialog.id);
      setDeleteDialog(null);
      setMilestoneOpen(false);
      setReleaseOpen(false);
      setMilestoneEditingId(null);
      setReleaseEditingId(null);
      setFormErr(null);
    } catch (e: unknown) {
      setFormErr(e instanceof Error ? e.message : 'Delete failed');
      setDeleteDialog(null);
    } finally {
      setDeleteLoading(false);
    }
  }, [deleteDialog, deleteMilestone, deleteRelease]);

  const submitMilestone = async () => {
    setFormErr(null);
    if (!milestoneForm.name.trim() || !milestoneForm.targetDate) {
      setFormErr('Name and target date are required.');
      return;
    }
    try {
      if (milestoneEditingId) {
        await updateMilestone(milestoneEditingId, {
          name: milestoneForm.name.trim(),
          description: milestoneForm.description.trim(),
          targetDate: milestoneForm.targetDate,
          lineColor: milestoneForm.lineColor,
        });
      } else {
        await createMilestone({
          name: milestoneForm.name.trim(),
          description: milestoneForm.description.trim(),
          targetDate: milestoneForm.targetDate,
          lineColor: milestoneForm.lineColor,
        });
      }
      setMilestoneOpen(false);
      setMilestoneEditingId(null);
      setMilestoneForm({
        name: '',
        description: '',
        targetDate: '',
        lineColor: DEFAULT_PLAN_MARKER_FORM_LINE,
      });
    } catch (err: unknown) {
      setFormErr(err instanceof Error ? err.message : 'Failed');
    }
  };

  const submitRelease = async () => {
    setFormErr(null);
    if (!releaseForm.name.trim() || !releaseForm.startDate || !releaseForm.releaseDate) {
      setFormErr('Name, start date, and release date are required.');
      return;
    }
    if (releaseForm.startDate > releaseForm.releaseDate) {
      setFormErr('Release date must be on or after start date.');
      return;
    }
    try {
      const bodyCommon = {
        name: releaseForm.name.trim(),
        description: releaseForm.description.trim(),
        startDate: releaseForm.startDate,
        releaseDate: releaseForm.releaseDate,
        lineColor: releaseForm.lineColor,
      };
      if (releaseEditingId) {
        await updateRelease(releaseEditingId, {
          ...bodyCommon,
          driverId: releaseForm.driverUserId || null,
        });
      } else {
        await createRelease({
          ...bodyCommon,
          ...(releaseForm.driverUserId ? { driverId: releaseForm.driverUserId } : {}),
        });
      }
      setReleaseOpen(false);
      setReleaseEditingId(null);
      setReleaseForm({
        name: '',
        description: '',
        startDate: '',
        releaseDate: '',
        driverUserId: '',
        lineColor: DEFAULT_PLAN_MARKER_FORM_LINE,
      });
    } catch (err: unknown) {
      setFormErr(err instanceof Error ? err.message : 'Failed');
    }
  };

  const main = (
    <div style={{ height: '100%', minHeight: 0, display: 'flex', overflow: 'hidden', flexDirection: 'column', flex: 1, minWidth: 0 }}>
      <div style={{ padding: 24, borderBottom: '1px solid #EAECF0', background: '#FFFFFF', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 600, color: '#101828', margin: 0 }}>Plan</h1>
            <p style={{ fontSize: 14, color: '#667085', marginTop: 6, marginBottom: 0 }}>
              Timeline view of workspace activities
              {workspaceName ? ` · ${workspaceName}` : ''}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {(['TODO', 'IN_PROGRESS', 'BLOCKED', 'WAITING', 'DONE'] as const).map((k) => (
              <Legend key={k} dot={STATUS_CATEGORY_BAR_FILL[k]} label={STATUS_CATEGORY_META[k].label} />
            ))}
          </div>
        </div>
        {kpis ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginTop: 16, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 14, flexWrap: 'wrap' }}>
              <span>
                <span style={{ color: '#667085' }}>Total:</span> <strong style={{ color: '#101828' }}>{kpis.totalPlan}</strong>
              </span>
              <span>
                <span style={{ color: '#667085' }}>To do:</span> <strong style={{ color: STATUS_CATEGORY_BAR_FILL.TODO }}>{kpis.todo}</strong>
              </span>
              <span>
                <span style={{ color: '#667085' }}>In progress:</span>{' '}
                <strong style={{ color: STATUS_CATEGORY_BAR_FILL.IN_PROGRESS }}>{kpis.inProgress}</strong>
              </span>
              <span>
                <span style={{ color: '#667085' }}>Blocked:</span> <strong style={{ color: STATUS_CATEGORY_BAR_FILL.BLOCKED }}>{kpis.blocked}</strong>
              </span>
              <span>
                <span style={{ color: '#667085' }}>Waiting:</span> <strong style={{ color: STATUS_CATEGORY_BAR_FILL.WAITING }}>{kpis.waiting}</strong>
              </span>
              <span>
                <span style={{ color: '#667085' }}>Completed:</span> <strong style={{ color: STATUS_CATEGORY_BAR_FILL.DONE }}>{kpis.completed}</strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#667085' }}>Overall progress:</span>
                <span
                  style={{
                    width: 96,
                    height: 8,
                    background: '#E4E7EC',
                    borderRadius: 99,
                    overflow: 'hidden',
                    display: 'inline-block',
                    verticalAlign: 'middle',
                  }}
                >
                  <span
                    style={{
                      display: 'block',
                      height: '100%',
                      width: `${kpis.overallProgressPct}%`,
                      background: STATUS_CATEGORY_BAR_FILL.DONE,
                      borderRadius: 99,
                    }}
                  />
                </span>
                <strong style={{ color: STATUS_CATEGORY_BAR_FILL.DONE }}>{kpis.overallProgressPct}%</strong>
              </span>
            </div>
            {canConfigure ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <ActionButton
                  icon={Flag}
                  text="Add milestone"
                  color="gray"
                  onClick={() => {
                    setFormErr(null);
                    setMilestoneEditingId(null);
                    setMilestoneForm({
                      name: '',
                      description: '',
                      targetDate: '',
                      lineColor: DEFAULT_PLAN_MARKER_FORM_LINE,
                    });
                    setMilestoneOpen(true);
                  }}
                />
                <ActionButton
                  icon={Package}
                  text="Add release"
                  color="gray"
                  onClick={() => {
                    setFormErr(null);
                    setReleaseEditingId(null);
                    setReleaseForm({
                      name: '',
                      description: '',
                      startDate: '',
                      releaseDate: '',
                      driverUserId: '',
                      lineColor: DEFAULT_PLAN_MARKER_FORM_LINE,
                    });
                    setReleaseOpen(true);
                  }}
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {loading ? (
        <div style={{ padding: 24, color: '#667085' }}>Loading plan…</div>
      ) : error ? (
        <div style={{ padding: 24, color: '#B42318' }}>{error}</div>
      ) : (
        <>
          <div
            ref={planHeaderScrollRef}
            onScroll={() => syncPlanHorizontalScroll('header')}
            onWheel={(event) => panTimelineWithWheel('header', event)}
            onPointerDown={(event) => beginTimelinePan('header', event)}
            onPointerMove={moveTimelinePan}
            onPointerUp={endTimelinePan}
            onPointerCancel={endTimelinePan}
            style={{ flexShrink: 0, overflowX: 'auto', overflowY: 'hidden', cursor: 'grab' }}
          >
            <div style={{ minWidth: rowMinW }}>
              <div style={{ display: 'flex', borderBottom: '1px solid #EAECF0', background: '#F9FAFB' }}>
                <div style={{ ...planLeftStickyCell('#F9FAFB', leftWidth, 30), padding: 12, fontSize: 14, fontWeight: 600, position: 'sticky' }}>
                  Activity
                  <div
                    data-plan-tree-resizer
                    role="separator"
                    aria-label="Resize activity column"
                    aria-orientation="vertical"
                    onPointerDown={beginTreeResize}
                    style={{
                      position: 'absolute',
                      top: 0,
                      right: -3,
                      bottom: 0,
                      width: 7,
                      cursor: 'col-resize',
                      zIndex: 6,
                    }}
                  />
                </div>
                <div style={{ flex: 1, display: 'flex', minWidth: timelineMinW }}>
                  {timelineColumns.map((m, i) => (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        minWidth: headerColumnMinW,
                        padding: 12,
                        borderRight: i === timelineColumns.length - 1 ? undefined : '1px solid #EAECF0',
                        textAlign: 'center',
                        fontSize: 12,
                        fontWeight: 600,
                        color: '#344054',
                      }}
                    >
                      {formatToolbarColumnLabel(viewRangeStart ? timelineScale : 'month', m)}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', borderBottom: '1px solid #EAECF0', background: '#F2F4F7' }}>
                <div
                  style={{
                    ...planLeftStickyCell('#F2F4F7', leftWidth, 30),
                    padding: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 14,
                    fontWeight: 600,
                  }}
                >
                  <Flag size={16} />
                  Milestones & releases
                </div>
                <div style={{ flex: 1, padding: 12, position: 'relative', minHeight: 64, minWidth: timelineMinW }}>
                  {timelineColumns.map((_, idx) =>
                    idx === 0 ? null : (
                      <div
                        key={`mg-${idx}`}
                        style={{
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          width: 1,
                          background: 'rgba(16, 24, 40, 0.12)',
                          left: `${(idx / Math.max(timelineColumns.length, 1)) * 100}%`,
                        }}
                      />
                    ),
                  )}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      width: 2,
                      background: '#101828',
                      left: `${todayPct}%`,
                      zIndex: 4,
                      transform: 'translateX(-50%)',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: -2,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: '#101828',
                        color: '#fff',
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: 4,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Today
                    </div>
                  </div>
                  {markerElements.header}
                </div>
              </div>
            </div>
          </div>

          <div
            ref={planBodyScrollRef}
            onScroll={() => syncPlanHorizontalScroll('body')}
            onWheel={(event) => panTimelineWithWheel('body', event)}
            onPointerDown={(event) => beginTimelinePan('body', event)}
            onPointerMove={moveTimelinePan}
            onPointerUp={endTimelinePan}
            onPointerCancel={endTimelinePan}
            style={{ flex: 1, minHeight: 0, overflow: 'auto', touchAction: 'pan-x pan-y' }}
          >
            <div style={{ position: 'relative', minWidth: rowMinW }}>
              {activityRows}
              <PlanTimelineDependencyOverlay
                edges={localBlockEdges}
                visibleRowMeta={visibleRowMeta}
                warningEdgeKeys={dependencyWarningEdgeKeys}
                height={dependencyOverlayHeight}
                rowWidth={rowMinW}
                timelineWidth={dependencyTimelineWidth}
                preview={dependencyPreview}
                onEdgeClick={(edge, point) => setDependencyDropdown({ edge, x: point.x, y: point.y })}
              />
              {markerElements.grid}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  width: 2,
                  background: '#101828',
                  pointerEvents: 'none',
                  zIndex: 4,
                  left: timelineXCalc(todayPct, leftWidth),
                  transform: 'translateX(-50%)',
                }}
              />
            </div>
          </div>
        </>
      )}

      {milestoneOpen ? (
        <div style={overlayWrap}>
          <div style={overlayCard}>
            <h3 style={{ marginTop: 0 }}>{milestoneEditingId ? 'Edit milestone' : 'Add milestone'}</h3>
            <label style={lbl}>Name</label>
            <input style={inp} value={milestoneForm.name} onChange={(e) => setMilestoneForm((f) => ({ ...f, name: e.target.value }))} />
            <label style={lbl}>Description</label>
            <textarea style={{ ...inp, minHeight: 72 }} value={milestoneForm.description} onChange={(e) => setMilestoneForm((f) => ({ ...f, description: e.target.value }))} />
            <label style={lbl}>Target date</label>
            <input type="date" style={inp} value={milestoneForm.targetDate} onChange={(e) => setMilestoneForm((f) => ({ ...f, targetDate: e.target.value }))} />
            <PlanMarkerLineColorField
              value={milestoneForm.lineColor}
              onChange={(lineColor) => setMilestoneForm((f) => ({ ...f, lineColor }))}
            />
            {formErr ? <p style={{ color: '#B42318', fontSize: 13 }}>{formErr}</p> : null}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginTop: 16,
                flexWrap: 'wrap',
              }}
            >
              <div>
                {milestoneEditingId && canConfigure ? (
                  <ActionButton
                    text="Delete"
                    color="danger"
                    onClick={() =>
                      setDeleteDialog({
                        kind: 'milestone',
                        id: milestoneEditingId,
                        itemLabel: milestoneForm.name.trim() || 'Unnamed milestone',
                      })
                    }
                  />
                ) : null}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <ActionButton
                  text="Cancel"
                  color="gray"
                  onClick={() => {
                    setMilestoneOpen(false);
                    setMilestoneEditingId(null);
                    setFormErr(null);
                  }}
                />
                <ActionButton text="Save" color="black" onClick={() => void submitMilestone()} />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {releaseOpen ? (
        <div style={overlayWrap}>
          <div style={overlayCard}>
            <h3 style={{ marginTop: 0 }}>{releaseEditingId ? 'Edit release' : 'Add release'}</h3>
            <label style={lbl}>Name</label>
            <input style={inp} value={releaseForm.name} onChange={(e) => setReleaseForm((f) => ({ ...f, name: e.target.value }))} />
            <label style={lbl}>Description</label>
            <textarea style={{ ...inp, minHeight: 72 }} value={releaseForm.description} onChange={(e) => setReleaseForm((f) => ({ ...f, description: e.target.value }))} />
            <label style={lbl}>Start date</label>
            <input type="date" style={inp} value={releaseForm.startDate} onChange={(e) => setReleaseForm((f) => ({ ...f, startDate: e.target.value }))} />
            <label style={lbl}>Release date</label>
            <input type="date" style={inp} value={releaseForm.releaseDate} onChange={(e) => setReleaseForm((f) => ({ ...f, releaseDate: e.target.value }))} />
            <label style={lbl}>Driver</label>
            <select
              style={inp}
              value={releaseForm.driverUserId}
              onChange={(e) => setReleaseForm((f) => ({ ...f, driverUserId: e.target.value }))}
            >
              <option value="">None</option>
              {driverOptions.map((o) => (
                <option key={o.userId} value={o.userId}>
                  {o.label}
                </option>
              ))}
            </select>
            <PlanMarkerLineColorField
              value={releaseForm.lineColor}
              onChange={(lineColor) => setReleaseForm((f) => ({ ...f, lineColor }))}
            />
            {formErr ? <p style={{ color: '#B42318', fontSize: 13 }}>{formErr}</p> : null}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginTop: 16,
                flexWrap: 'wrap',
              }}
            >
              <div>
                {releaseEditingId && canConfigure ? (
                  <ActionButton
                    text="Delete"
                    color="danger"
                    onClick={() =>
                      setDeleteDialog({
                        kind: 'release',
                        id: releaseEditingId,
                        itemLabel: releaseForm.name.trim() || 'Unnamed release',
                      })
                    }
                  />
                ) : null}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <ActionButton
                  text="Cancel"
                  color="gray"
                  onClick={() => {
                    setReleaseOpen(false);
                    setReleaseEditingId(null);
                    setFormErr(null);
                  }}
                />
                <ActionButton text="Save" color="black" onClick={() => void submitRelease()} />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && !error && plan && viewRangeStart ? (
        <div
          style={{
            position: 'fixed',
            right: 72,
            bottom: 16,
            zIndex: 40,
            maxWidth: 'calc(100vw - 96px)',
          }}
        >
          <PlanTimelineToolbar
            scale={timelineScale}
            zoom={timelineZoom}
            onScaleChange={(ns) => {
              const mid = getViewportMidMs(viewRangeStart, timelineScale);
              setTimelineScale(ns);
              setViewRangeStart(rangeStartForScaleAndCenter(ns, mid));
            }}
            onPrev={() => setViewRangeStart((r) => (r ? panRangeStart(r, timelineScale, -1) : r))}
            onNext={() => setViewRangeStart((r) => (r ? panRangeStart(r, timelineScale, 1) : r))}
            onToday={() => setViewRangeStart(rangeStartForScaleAndCenter(timelineScale, Date.now()))}
            onZoomOut={() => setTimelineZoom((current) => Math.max(0.75, Math.round((current - 0.25) * 100) / 100))}
            onZoomIn={() => setTimelineZoom((current) => Math.min(2, Math.round((current + 0.25) * 100) / 100))}
          />
        </div>
      ) : null}

      <ConfirmDeleteModal
        isOpen={deleteDialog !== null}
        title={deleteDialog?.kind === 'release' ? 'Delete release' : 'Delete milestone'}
        message={
          deleteDialog?.kind === 'release'
            ? 'This permanently removes the release marker from the workspace plan. Activities are not deleted.'
            : 'This permanently removes the milestone from the workspace plan. Activities are not deleted.'
        }
        itemLabel={deleteDialog?.itemLabel ?? ''}
        requireTypedConfirm
        loading={deleteLoading}
        onCancel={() => {
          if (!deleteLoading) setDeleteDialog(null);
        }}
        onConfirm={() => void runMarkerDelete()}
      />
    </div>
  );

  return (
    <div style={{ flex: 1, minHeight: 0, height: '100%', display: 'flex', overflow: 'hidden', flexDirection: 'column' }}>
      {main}
      {selectedId && workspaceId && useOverlayPanel ? (
        <ActivityDetailOverlay
          activityId={selectedId}
          onClose={closeDetail}
          onExpand={(id, path) => navigate(activityHref(workspaceId!, id, path))}
          onOpenRelatedActivity={(target) => setSelectedId(target.id)}
        />
      ) : null}
      {selectedId && workspaceId && !useOverlayPanel ? (
        <ActivityDetailModal
          activityId={selectedId}
          onClose={closeDetail}
          onExpand={(id, path) => navigate(activityHref(workspaceId!, id, path))}
          onOpenRelatedActivity={(target) => setSelectedId(target.id)}
        />
      ) : null}
      {dependencyDropdown && plan ? (
        <DependencyDetailsDropdown
          edge={dependencyDropdown.edge}
          x={dependencyDropdown.x}
          y={dependencyDropdown.y}
          source={findPlanActivity(plan.activities, dependencyDropdown.edge.sourceActivityId)}
          target={findPlanActivity(plan.activities, dependencyDropdown.edge.targetActivityId)}
          onClose={() => setDependencyDropdown(null)}
          onRemove={async () => {
            if (!dependencyDropdown.edge.relationshipId) {
              showToast({ variant: 'red', message: 'Dependency id missing; reload and try again' });
              return;
            }
            try {
              await deleteRelationship(dependencyDropdown.edge.relationshipId);
              setLocalBlockEdges((prev) =>
                prev.filter((edge) => edge.relationshipId !== dependencyDropdown.edge.relationshipId)
              );
              setDependencyDropdown(null);
              showToast({ variant: 'blue', message: 'Dependency removed', icon: { name: 'Unlink' } });
            } catch (err) {
              showToast({ variant: 'red', message: err instanceof Error ? err.message : 'Remove dependency failed' });
            }
          }}
        />
      ) : null}
    </div>
  );
}

const overlayWrap: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(16,24,40,0.35)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 50,
};

const overlayCard: CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: 440,
  maxWidth: '90vw',
  boxShadow: '0 12px 32px rgba(16,24,40,0.12)',
};

function PlanMarkerLineColorField({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  return (
    <>
      <label style={lbl}>Line color</label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
        {KANBAN_COLUMN_COLOR_OPTIONS.map((c) => (
          <button
            key={c.value}
            type="button"
            title={c.name}
            onClick={() => onChange(c.value)}
            style={{
              width: 28,
              height: 28,
              borderRadius: 6,
              border: value === c.value ? '2px solid #101828' : '1px solid #D0D5DD',
              background: c.value,
              cursor: 'pointer',
              padding: 0,
            }}
          />
        ))}
      </div>
    </>
  );
}

const lbl: CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, color: '#344054', marginTop: 10 };
const inp: CSSProperties = {
  width: '100%',
  marginTop: 4,
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid #D0D5DD',
  fontSize: 14,
};

const markerNameHeaderStyle: CSSProperties = {
  fontSize: 11,
  color: '#667085',
  fontWeight: 500,
  lineHeight: 1.2,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  flex: 1,
  minWidth: 0,
};

const markerNameGridStyle: CSSProperties = {
  fontSize: 10,
  color: '#667085',
  fontWeight: 500,
  lineHeight: 1.2,
  maxWidth: 120,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
};

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: 12, height: 12, borderRadius: 4, background: dot }} />
      <span style={{ fontSize: 12, color: '#344054' }}>{label}</span>
    </div>
  );
}

function DependencyDetailsDropdown({
  edge,
  x,
  y,
  source,
  target,
  onClose,
  onRemove,
}: {
  edge: PlanBlockEdgeApi;
  x: number;
  y: number;
  source: PlanActivityApi | null;
  target: PlanActivityApi | null;
  onClose: () => void;
  onRemove: () => void | Promise<void>;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const overlapDays = getDependencyOverlapDays(source, target);

  return (
    <>
      <button
        type="button"
        aria-label="Close dependency details"
        onClick={onClose}
        style={{ position: 'fixed', inset: 0, zIndex: 190, border: 'none', background: 'transparent', padding: 0 }}
      />
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Dependency details"
        style={{
          position: 'fixed',
          left: Math.min(x + 8, window.innerWidth - 340),
          top: Math.min(y + 8, window.innerHeight - 260),
          width: 320,
          background: '#FFFFFF',
          border: '1px solid #EAECF0',
          borderRadius: 10,
          boxShadow: '0 8px 24px rgba(16, 24, 40, 0.12)',
          zIndex: 200,
          padding: 10,
        }}
      >
        <DependencyActivityRow activity={source} fallback="Source activity" />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 10, padding: '10px 6px' }}>
          <div style={{ height: 1, background: '#D0D5DD' }} />
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 999,
              background: '#344054',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title="blocks"
          >
            <Link2 size={15} />
          </div>
          <div style={{ height: 1, background: '#D0D5DD' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '0 6px 10px' }}>
          <span style={{ fontSize: 13, color: '#344054', fontWeight: 600 }}>blocks</span>
          <button
            type="button"
            title="Remove dependency"
            aria-label={`Remove dependency ${source?.key || edge.sourceActivityId} to ${target?.key || edge.targetActivityId}`}
            onClick={() => void onRemove()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 30,
              height: 30,
              border: '1px solid #EAECF0',
              borderRadius: 8,
              background: '#FFFFFF',
              color: '#B42318',
              cursor: 'pointer',
            }}
          >
            <Trash2 size={15} />
          </button>
        </div>
        <DependencyActivityRow activity={target} fallback="Target activity" />
        {overlapDays > 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, padding: '8px 10px', borderRadius: 8, background: '#FFFAEB', color: '#B54708', fontSize: 12, fontWeight: 600 }}>
            <Flag size={14} />
            Dates overlap ({overlapDays} {overlapDays === 1 ? 'day' : 'days'})
          </div>
        ) : null}
      </div>
    </>
  );
}

function DependencyActivityRow({ activity, fallback }: { activity: PlanActivityApi | null; fallback: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 6px', minWidth: 0 }}>
      {activity ? <TypeIcon icon={activity.activityTypeIcon} color={activity.activityTypeColor} /> : <Link2 size={16} />}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span style={{ fontSize: 12, fontFamily: 'monospace', color: '#1570EF', fontWeight: 700 }}>{activity?.key || 'Activity'}</span>
          <span style={{ fontSize: 12, color: '#667085', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {activity?.summary || fallback}
          </span>
        </div>
      </div>
    </div>
  );
}
