import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { AlertTriangle, Ban, CalendarClock, Filter, Settings2 } from 'lucide-react';

import ActionButton from '../../../../shared/components/ActionButton';
import ActionKpiButton from '../../../../shared/components/ActionKpiButton';
import FilterOptionMultiSelector from '../../../../shared/components/FilterOptionMultiSelector';
import useMediaQuery from '../../../../shared/hooks/useMediaQuery';
import { DETAIL_SPLIT_MEDIA_QUERY } from '../../../../shared/lib/viewportBreakpoints';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../../shared/components/WorkspaceSelector';
import { KanbanCard, useKanbanDndSensors } from '../../../../shared/components/kanban';
import { showToast } from '../../../../shared/components/toast';
import type { UiPreferencesV1 } from '../../../../shared/lib/uiPreferences';
import { usePreferences } from '../../../../shared/lib/usePreferences';
import { getCurrentUser } from '../../../../shared/lib/auth';
import ActivityDetailModal from '../ActivityDetailModal';
import ActivityDetailPanel from '../ActivityDetailPanel';
import ActivityDetailResizeHandle from '../ActivityDetailResizeHandle';
import { useActivityDetailPanelWidth } from '../../hooks/useActivityDetailPanelWidth';
import { useSharedBoardClock } from '../time/useSharedBoardClock';
import MyWorkQuickFiltersBar from './MyWorkQuickFiltersBar';
import MyWorkColumn from './MyWorkColumn';
import MyWorkCustomizeModal from './MyWorkCustomizeModal';
import MyWorkStatusTransitionModal from './MyWorkStatusTransitionModal';
import MyWorkMoveToWaitingModal from './MyWorkMoveToWaitingModal';
import MyWorkNeedsAttentionModal from './MyWorkNeedsAttentionModal';
import MyWorkLeaveNeedsAttentionModal from './MyWorkLeaveNeedsAttentionModal';
import { buildMyWorkHeaderSearchUrl } from '../../lib/myWorkSearchUrl';
import { mergeMyWorkUiConfig, parseColumnDroppableId, type MyWorkColumnCard, type MyWorkColumnKey } from '../../lib/myWorkColumns';
import {
  type ActivityStatusCategoryKey,
  resolveEffectiveStatusKeys,
  type StatusCatalogEntry,
} from '../../lib/myWorkQuadrants';
import type { MyWorkColumnFetchFilters } from '../../hooks/useMyWorkColumnPage';
import {
  applyAutoOrPickerDrop,
  executeAutoTransition,
  fetchValidTransitions,
  moveActivityToStatus,
  patchActivity,
  previewMyWorkColumnDrop,
  resolveMyWorkDropAction,
  transitionsForColumn,
  type ActivityValidStatus,
  type MyWorkDropUiAction,
} from '../../lib/myWorkDropResolver';
import type { KanbanDragSessionChrome } from '../../../../shared/components/kanban';
import type { WaitingModalResult } from './MyWorkMoveToWaitingModal';
import type { NeedsAttentionModalResult } from './MyWorkNeedsAttentionModal';
import type { LeaveNeedsAttentionModalResult } from './MyWorkLeaveNeedsAttentionModal';
import { useMyWorkQuickFilterCounts } from '../../hooks/useMyWorkQuickFilterCounts';

type StatusMeta = StatusCatalogEntry & { name: string };

type PendingDrop = {
  card: MyWorkColumnCard;
  fromColumn: MyWorkColumnKey;
  toColumn: MyWorkColumnKey;
  action: MyWorkDropUiAction;
};

type PriorityOptionRow = { id: string; key?: string; name: string; color?: string | null };

/** Prefer My Work column droppables under the pointer (NG-757-P10) — default collision often keeps `over` on the source sortable. */
const myWorkCollisionDetection: CollisionDetection = (args) => {
  const isColumn = (id: string | number) => String(id).startsWith('my-work-col:');
  const pointerHits = pointerWithin(args);
  const pointerCols = pointerHits.filter((c) => isColumn(c.id));
  if (pointerCols.length > 0) return pointerCols;
  const rectHits = rectIntersection(args);
  const rectCols = rectHits.filter((c) => isColumn(c.id));
  if (rectCols.length > 0) return rectCols;
  if (pointerHits.length > 0) return pointerHits;
  if (rectHits.length > 0) return rectHits;
  return closestCorners(args);
};

export default function MyWorkDesktopKanban() {
  const navigate = useNavigate();
  const sensors = useKanbanDndSensors();
  const viewerUserId = getCurrentUser()?.id ?? null;
  const useSplitPanel = useMediaQuery(DETAIL_SPLIT_MEDIA_QUERY);
  const { widthPx: detailPanelWidthPx, onWidthChange: onDetailWidthChange, onWidthCommit: onDetailWidthCommit } =
    useActivityDetailPanelWidth();
  const { counts: quickCounts, loading: quickCountsLoading } = useMyWorkQuickFilterCounts();

  const { preferences: prefs, syncState, setNamespace } = usePreferences();
  const uiConfig = useMemo(
    () => mergeMyWorkUiConfig((prefs || ({ version: 1 } as UiPreferencesV1)) as UiPreferencesV1),
    [prefs],
  );

  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const [duePreset, setDuePreset] = useState<'today' | 'overdue' | null>(null);
  const [blockedOnly, setBlockedOnly] = useState(false);
  const [priorityFilterIds, setPriorityFilterIds] = useState<string[]>([]);
  const [priorityCatalog, setPriorityCatalog] = useState<PriorityOptionRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [statuses, setStatuses] = useState<StatusMeta[]>([]);
  const statusCatalog = useMemo<StatusCatalogEntry[]>(
    () => statuses.map((s) => ({ key: s.key, category: s.category })),
    [statuses],
  );

  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const nowMs = useSharedBoardClock(true);
  const [activeDragCard, setActiveDragCard] = useState<MyWorkColumnCard | null>(null);
  /** null = transitions still loading (NG-757-P10); [] = loaded empty */
  const [dragValidStatuses, setDragValidStatuses] = useState<ActivityValidStatus[] | null>(null);
  const [pendingDrop, setPendingDrop] = useState<PendingDrop | null>(null);
  const [dropSaving, setDropSaving] = useState(false);
  const [waitingStatuses, setWaitingStatuses] = useState<ActivityValidStatus[]>([]);
  const [attentionStatuses, setAttentionStatuses] = useState<ActivityValidStatus[]>([]);
  const [leaveStatuses, setLeaveStatuses] = useState<ActivityValidStatus[]>([]);

  const refreshers = useRef<Partial<Record<MyWorkColumnKey, () => void>>>({});
  /** Last non-source column under pointer during drag — fallback when event.over is wrong/null (NG-757-P10). */
  const hoverDropColumnRef = useRef<MyWorkColumnKey | null>(null);
  const registerRefresh = useCallback((columnKey: MyWorkColumnKey, refresh: () => void) => {
    refreshers.current[columnKey] = refresh;
  }, []);

  const refreshAll = useCallback(() => {
    Object.values(refreshers.current).forEach((fn) => fn?.());
  }, []);

  const priorityKeys = useMemo(() => {
    if (!priorityFilterIds.length) return undefined;
    const keys = priorityFilterIds
      .map((id) => priorityCatalog.find((p) => p.id === id)?.key)
      .filter((k): k is string => Boolean(k));
    return keys.length ? keys : undefined;
  }, [priorityFilterIds, priorityCatalog]);

  const filters: MyWorkColumnFetchFilters = useMemo(
    () => ({
      workspaceId,
      duePreset,
      blockedOnly: blockedOnly || undefined,
      priorityKeys,
    }),
    [workspaceId, duePreset, blockedOnly, priorityKeys],
  );

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
        const [statusRes, wsRes] = await Promise.all([
          fetch(`${base}/api/workspace-settings/activity-statuses`, { credentials: 'include' }),
          fetch(`${base}/api/workspaces`, { credentials: 'include' }),
        ]);
        if (!cancelled && statusRes.ok) {
          const data = (await statusRes.json()) as Array<{ key: string; name: string; category: ActivityStatusCategoryKey }>;
          if (Array.isArray(data) && data.length) setStatuses(data);
        }
        if (!cancelled && wsRes.ok) {
          const data = (await wsRes.json()) as WorkspaceSelectorOption[] | { workspaces?: WorkspaceSelectorOption[] };
          const list = Array.isArray(data) ? data : Array.isArray(data.workspaces) ? data.workspaces : [];
          setWorkspaces(list.map((w) => ({ id: w.id, name: w.name, slug: w.slug, type: w.type })));
        }
        const optRes = await fetch(`${base}/api/search/options`, { credentials: 'include' });
        if (!cancelled && optRes.ok) {
          const optData = (await optRes.json()) as { priorities?: PriorityOptionRow[] };
          setPriorityCatalog(Array.isArray(optData.priorities) ? optData.priorities : []);
        }
      } catch {
        /* ignore */
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  const displayKpi = (n: number) => (quickCountsLoading ? 0 : n);

  const kpiActiveStyle = (active: boolean): React.CSSProperties | undefined =>
    active ? { outline: '2px solid #111827', borderRadius: 8, outlineOffset: 0 } : undefined;

  const handleSaveCustomize = async (payload: {
    quadrants: typeof uiConfig.quadrants;
    columns: NonNullable<UiPreferencesV1['myWork']>['columns'];
  }) => {
    if (syncState === 'hydrated') {
      const nextMyWork: NonNullable<UiPreferencesV1['myWork']> = {
        version: 1,
        quadrants: payload.quadrants,
        columns: payload.columns,
      };
      await setNamespace('myWork', nextMyWork, { source: 'user' });
    }
    setCustomizeOpen(false);
    refreshAll();
  };

  const onDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as { card?: MyWorkColumnCard } | undefined;
    if (!data?.card) return;
    hoverDropColumnRef.current = null;
    setActiveDragCard(data.card);
    setDragValidStatuses(null);
    void fetchValidTransitions(data.card.id).then((valid) => {
      setDragValidStatuses(valid);
    });
  };

  const onDragOver = (event: DragOverEvent) => {
    const sourceColumn = (event.active.data.current as { card?: MyWorkColumnCard } | undefined)?.card?.columnKey;
    const collisions = event.collisions ?? [];
    for (const hit of collisions) {
      const col = parseColumnDroppableId(String(hit.id));
      if (col && col !== sourceColumn) {
        hoverDropColumnRef.current = col;
        return;
      }
    }
    const overId = event.over?.id;
    if (typeof overId !== 'string') return;
    const col = parseColumnDroppableId(overId);
    if (col) hoverDropColumnRef.current = col;
  };

  const clearDragSession = () => {
    setActiveDragCard(null);
    setDragValidStatuses(null);
  };

  const dragSessionForColumn = useCallback(
    (columnKey: MyWorkColumnKey): KanbanDragSessionChrome | undefined => {
      if (!activeDragCard) return undefined;
      const fromColumn = activeDragCard.columnKey;
      const preview = previewMyWorkColumnDrop({
        fromColumn,
        toColumn: columnKey,
        valid: dragValidStatuses,
        quadrants: uiConfig.quadrants,
        catalog: statusCatalog,
      });
      const isSource = fromColumn === columnKey;
      let hintNote: string | undefined;
      if (
        fromColumn === 'needsAttention' &&
        !isSource &&
        preview.canDrop &&
        (columnKey === 'readyToStart' || columnKey === 'activeWork' || columnKey === 'waiting')
      ) {
        hintNote = 'Opens leave Needs Attention flow';
      } else if (preview.mode === 'modal' && columnKey === 'waiting') {
        hintNote = 'Opens Waiting flow';
      } else if (preview.mode === 'modal' && columnKey === 'needsAttention') {
        hintNote = 'Opens Needs attention flow';
      }
      return {
        active: true,
        canDrop: isSource ? false : preview.canDrop,
        isSource,
        statusHints: preview.statuses.map((s) => ({ id: s.id, name: s.name })),
        hintNote,
      };
    },
    [activeDragCard, dragValidStatuses, uiConfig.quadrants, statusCatalog],
  );

  const onDragEnd = async (event: DragEndEvent) => {
    // Cards unmount while dragging (KanbanColumnShell hideCards) — sortable active data can lose `card`.
    // Prefer event payload, fall back to session card captured on drag start (NG-757-P10).
    const card =
      (event.active.data.current as { card?: MyWorkColumnCard } | undefined)?.card ?? activeDragCard;
    const overId = event.over?.id;
    const hovered = hoverDropColumnRef.current;
    hoverDropColumnRef.current = null;

    let toColumn = typeof overId === 'string' ? parseColumnDroppableId(overId) : null;
    // Prefer last hovered target column when over is missing, non-column, or stuck on source (P10).
    if ((!toColumn || (card && toColumn === card.columnKey)) && hovered && (!card || hovered !== card.columnKey)) {
      toColumn = hovered;
    }
    clearDragSession();
    if (!card) return;
    if (!toColumn) return;

    const fromColumn = card.columnKey;
    if (fromColumn === toColumn) return;

    const action = resolveMyWorkDropAction({
      fromColumn,
      toColumn,
      card,
      quadrants: uiConfig.quadrants,
      catalog: statusCatalog,
    });

    if (action.kind === 'noop') return;

    if (action.kind === 'waiting-modal') {
      const valid = await fetchValidTransitions(card.id);
      const waitingKeys = resolveEffectiveStatusKeys(uiConfig.quadrants.waiting, statusCatalog);
      const options = valid.filter((s) => waitingKeys.includes(s.key) && s.category !== 'BLOCKED');
      setWaitingStatuses(options);
      setPendingDrop({ card, fromColumn, toColumn, action });
      return;
    }

    if (action.kind === 'needs-attention-modal') {
      const valid = await fetchValidTransitions(card.id);
      setAttentionStatuses(valid);
      setPendingDrop({ card, fromColumn, toColumn, action });
      return;
    }

    if (action.kind === 'leave-needs-attention-modal') {
      const valid = await fetchValidTransitions(card.id);
      // May be empty when already In Progress → Active Work; modal still opens for due/priority (status optional).
      const candidates = transitionsForColumn(valid, action.targetColumn, uiConfig.quadrants, statusCatalog);
      setLeaveStatuses(candidates);
      setPendingDrop({ card, fromColumn, toColumn, action });
      return;
    }

    if (action.kind === 'status-picker') {
      const resolved = await applyAutoOrPickerDrop({
        action,
        card,
        quadrants: uiConfig.quadrants,
        catalog: statusCatalog,
      });
      if (resolved.kind === 'auto') {
        const ok = await executeAutoTransition(card, resolved.statusId);
        if (ok) refreshAll();
        else showToast({ variant: 'red', message: 'Could not move card' });
        return;
      }
      if (resolved.kind === 'denied') {
        showToast({ variant: 'red', message: resolved.message });
        return;
      }
      setPendingDrop({ card, fromColumn, toColumn, action: resolved });
      return;
    }
  };

  const closePending = () => {
    setPendingDrop(null);
    setDropSaving(false);
  };

  const handleStatusPick = async (statusId: string) => {
    if (!pendingDrop) return;
    setDropSaving(true);
    const picked = (pendingDrop as any)?.candidates?.find?.((s: { id: string }) => s.id === statusId);
    const ok = await moveActivityToStatus(pendingDrop.card.id, statusId, {
      activityKey: pendingDrop.card.activityKey,
      activityName: pendingDrop.card.title,
      category: picked?.category,
    });
    setDropSaving(false);
    if (ok) {
      closePending();
      refreshAll();
    }
  };

  const handleWaitingSave = async (result: WaitingModalResult) => {
    if (!pendingDrop) return;
    setDropSaving(true);
    try {
      const patch: Record<string, unknown> = {};
      if (result.assigneeId !== undefined) patch.assigneeId = result.assigneeId;
      if (result.reporterId !== undefined) patch.reporterId = result.reporterId;
      if (Object.keys(patch).length) {
        const ok = await patchActivity(pendingDrop.card.id, patch);
        if (!ok) throw new Error('patch failed');
      }
      if (result.statusId) {
        const ok = await moveActivityToStatus(pendingDrop.card.id, result.statusId, {
          activityKey: pendingDrop.card.activityKey,
          activityName: pendingDrop.card.title,
        });
        if (!ok) throw new Error('status failed');
      }
      closePending();
      refreshAll();
    } catch {
      showToast({ variant: 'red', message: 'Could not move to Waiting' });
    } finally {
      setDropSaving(false);
    }
  };

  const handleAttentionSave = async (result: NeedsAttentionModalResult) => {
    if (!pendingDrop) return;
    setDropSaving(true);
    try {
      const body: Record<string, unknown> = {};
      if (result.priorityKey) body.priorityKey = result.priorityKey;
      if (result.dueDateIso) body.dueDate = result.dueDateIso;
      if (Object.keys(body).length) {
        await patchActivity(pendingDrop.card.id, body);
      }
      if (result.markBlocked && result.statusId) {
        await moveActivityToStatus(pendingDrop.card.id, result.statusId, {
          activityKey: pendingDrop.card.activityKey,
          activityName: pendingDrop.card.title,
          category: 'BLOCKED',
        });
      }
      closePending();
      refreshAll();
    } catch {
      showToast({ variant: 'red', message: 'Could not update card' });
    } finally {
      setDropSaving(false);
    }
  };

  const handleLeaveNeedsAttentionSave = async (result: LeaveNeedsAttentionModalResult) => {
    if (!pendingDrop) return;
    setDropSaving(true);
    try {
      const body: Record<string, unknown> = {
        dueDate: result.dueDateIso,
      };
      if (result.clearPriority) body.priorityOptionId = null;
      else if (result.priorityOptionId) body.priorityOptionId = result.priorityOptionId;
      const okPatch = await patchActivity(pendingDrop.card.id, body);
      if (!okPatch) throw new Error('patch failed');
      if (result.statusId) {
        const okMove = await moveActivityToStatus(pendingDrop.card.id, result.statusId, {
          activityKey: pendingDrop.card.activityKey,
          activityName: pendingDrop.card.title,
        });
        if (!okMove) throw new Error('status failed');
      }
      closePending();
      refreshAll();
    } catch {
      showToast({ variant: 'red', message: 'Could not leave Needs Attention' });
    } finally {
      setDropSaving(false);
    }
  };

  const rcFilter = uiConfig.recentlyCompletedFilter;

  return (
    <div style={{ padding: '20px 24px', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', flexShrink: 0 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 900, color: '#111827' }}>My Work</div>
          <div style={{ fontSize: 13, color: '#667085', marginTop: 2 }}>
            Personal Kanban across your workspaces — drag cards to update status (no board rank).
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ActionButton text="View all" icon={Filter} color="gray" enabled onClick={() => navigate(buildMyWorkHeaderSearchUrl())} />
          <ActionButton text="Customize" icon={Settings2} color="gray" enabled onClick={() => setCustomizeOpen(true)} />
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          alignItems: 'center',
          padding: 12,
          border: '1px solid #EAECF0',
          borderRadius: 10,
          background: 'var(--ng-surface-panel, #fff)',
          flexShrink: 0,
        }}
      >
        <div style={{ minWidth: 180, flex: '1 1 180px' }}>
          <WorkspaceSelector
            workspaces={workspaces}
            value={workspaceId}
            onChange={(id) => setWorkspaceId(id)}
            placeholder="All workspaces"
            allowClear
          />
        </div>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search activities…"
          aria-label="Search activities"
          style={{
            flex: '1 1 200px',
            minWidth: 160,
            border: '1px solid #D0D5DD',
            borderRadius: 8,
            padding: '8px 12px',
            fontSize: 13,
          }}
        />
        <div style={kpiActiveStyle(duePreset === 'today')}>
          <ActionKpiButton
            text="Due today"
            icon={CalendarClock}
            kpi={displayKpi(quickCounts.dueToday)}
            kpiColor="red"
            enabled
            onClick={() => setDuePreset((p) => (p === 'today' ? null : 'today'))}
          />
        </div>
        <div style={kpiActiveStyle(duePreset === 'overdue')}>
          <ActionKpiButton
            text="Overdue"
            icon={AlertTriangle}
            kpi={displayKpi(quickCounts.overdue)}
            kpiColor="red"
            enabled
            onClick={() => setDuePreset((p) => (p === 'overdue' ? null : 'overdue'))}
          />
        </div>
        <div style={kpiActiveStyle(blockedOnly)}>
          <ActionKpiButton
            text="Blocked"
            icon={Ban}
            kpi={displayKpi(quickCounts.blocked)}
            kpiColor="blue"
            enabled
            onClick={() => setBlockedOnly((v) => !v)}
          />
        </div>
        <div style={{ minWidth: 180, flex: '1 1 180px' }}>
          <FilterOptionMultiSelector
            aria-label="Priority"
            placeholder="Any priority"
            options={priorityCatalog.map((p) => ({ id: p.id, label: p.name, color: p.color }))}
            value={priorityFilterIds}
            onChange={setPriorityFilterIds}
          />
        </div>
        {rcFilter !== 'all' ? (
          <span style={{ fontSize: 12, color: '#667085' }}>Recently completed: {rcFilter}</span>
        ) : null}
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'stretch',
          overflow: 'hidden',
          gap: 0,
        }}
      >
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, overflowX: 'auto', overflowY: 'hidden', paddingBottom: 8, display: 'flex', flexDirection: 'column' }}>
          <DndContext
            sensors={sensors}
            collisionDetection={myWorkCollisionDetection}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={(e) => void onDragEnd(e)}
            onDragCancel={() => {
              hoverDropColumnRef.current = null;
              clearDragSession();
            }}
          >
            <div
              style={{
                display: 'flex',
                gap: 16,
                alignItems: 'stretch',
                flex: 1,
                minHeight: 0,
                height: '100%',
                minWidth: 'max-content',
              }}
            >
              {uiConfig.order.map((columnKey) => (
                <MyWorkColumn
                  key={columnKey}
                  columnKey={columnKey}
                  filters={filters}
                  cardFieldKeys={uiConfig.cardFieldKeys}
                  hidden={uiConfig.visibility[columnKey] === false}
                  recentlyCompletedFilter={uiConfig.recentlyCompletedFilter}
                  viewerUserId={viewerUserId}
                  searchQuery={searchQuery}
                  columnTitle={uiConfig.columnLabels[columnKey]}
                  accentColor={uiConfig.columnColors[columnKey]}
                  dragSession={dragSessionForColumn(columnKey)}
                  nowMs={nowMs}
                  onCardClick={(card) => setDetailId(card.id)}
                  onRegisterRefresh={registerRefresh}
                />
              ))}
            </div>
            <DragOverlay>
              {activeDragCard ? (
                <KanbanCard
                  card={{
                    id: activeDragCard.id,
                    activityKey: activeDragCard.activityKey,
                    title: activeDragCard.title,
                    workspaceName: activeDragCard.workspaceName,
                    statusName: activeDragCard.statusName,
                    statusCategory: activeDragCard.statusCategory,
                    priorityName: activeDragCard.priorityName,
                    dueDateIso: activeDragCard.dueDateIso,
                    spentMinutes: activeDragCard.spentMinutes ?? 0,
                    activeSessionStartedAt: activeDragCard.activeSessionStartedAt ?? null,
                  }}
                  fieldKeys={uiConfig.cardFieldKeys}
                  nowMs={nowMs}
                  dragging
                />
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>
        {useSplitPanel && detailId ? (
          <div style={{ width: detailPanelWidthPx, flexShrink: 0, minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative' }}>
            <ActivityDetailResizeHandle
              widthPx={detailPanelWidthPx}
              onWidthChange={onDetailWidthChange}
              onWidthCommit={onDetailWidthCommit}
            />
            <ActivityDetailPanel activityId={detailId} onClose={() => setDetailId(null)} />
          </div>
        ) : null}
      </div>

      <div style={{ flexShrink: 0 }}>
        <MyWorkQuickFiltersBar />
      </div>

      {customizeOpen ? (
        <MyWorkCustomizeModal
          statuses={statuses}
          prefs={(prefs || ({ version: 1 } as UiPreferencesV1)) as UiPreferencesV1}
          onClose={() => setCustomizeOpen(false)}
          onSave={handleSaveCustomize}
        />
      ) : null}

      {detailId && !useSplitPanel ? (
        <ActivityDetailModal activityId={detailId} onClose={() => setDetailId(null)} />
      ) : null}

      {pendingDrop?.action.kind === 'status-picker' ? (
        <MyWorkStatusTransitionModal
          card={pendingDrop.card}
          targetColumn={pendingDrop.toColumn}
          candidates={pendingDrop.action.candidates}
          onClose={closePending}
          onPick={handleStatusPick}
          saving={dropSaving}
        />
      ) : null}

      {pendingDrop?.action.kind === 'waiting-modal' ? (
        <MyWorkMoveToWaitingModal
          card={pendingDrop.card}
          optionalStatus={pendingDrop.action.optionalStatus}
          statusOptions={waitingStatuses}
          onClose={closePending}
          onSave={handleWaitingSave}
          saving={dropSaving}
        />
      ) : null}

      {pendingDrop?.action.kind === 'needs-attention-modal' ? (
        <MyWorkNeedsAttentionModal
          card={pendingDrop.card}
          statusOptions={attentionStatuses}
          onClose={closePending}
          onSave={handleAttentionSave}
          saving={dropSaving}
        />
      ) : null}

      {pendingDrop?.action.kind === 'leave-needs-attention-modal' ? (
        <MyWorkLeaveNeedsAttentionModal
          card={pendingDrop.card}
          targetColumn={pendingDrop.action.targetColumn}
          statusOptions={leaveStatuses}
          onClose={closePending}
          onSave={handleLeaveNeedsAttentionSave}
          saving={dropSaving}
        />
      ) : null}
    </div>
  );
}
