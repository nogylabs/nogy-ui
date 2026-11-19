import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import BoardLayoutShell from '../../shared/layouts/BoardLayoutShell';
import KanbanToolbar from '../../kanban/components/KanbanToolbar';
import BoardSettingsModal from '../../kanban/components/BoardSettingsModal';
import ActivityDetailPanel from '../../../activities/components/ActivityDetailPanel';
import ActivityDetailResizeHandle from '../../../activities/components/ActivityDetailResizeHandle';
import { useActivityDetailPanelWidth } from '../../../activities/hooks/useActivityDetailPanelWidth';
import ActivityDetailModal from '../../../activities/components/ActivityDetailModal';
import { getToken, getCurrentUser, IDENTITY_USER_UPDATED_EVENT } from '../../../../shared/lib/auth';
import { resolveViewerTokensInIdList } from '../../../../shared/lib/viewer-user-filter';
import type { UserSelectorOption } from '../../../../shared/components/UserSelector';
import type { ActivityTypeTagOption } from '../../../../shared/components/ActivityTypeTagSelector';
import type { StatusTagOption } from '../../../../shared/components/StatusTagSelector';
import {
  createDndHandlers,
  sortActivities,
  SortOption,
  type RankDropIndicator,
} from '../../kanban/lib/kanban-dnd';
import type { ScrumViewMode, ScrumSprint, ScrumTask } from '../lib/scrum-types';
import { fetchBoardToolbarFilterOptions, workflowStatusesForBoardColumns } from '../../shared/board-toolbar-filter-options';
import { formatBoardToolbarTitle } from '../../shared/board-display';
import { fetchWorkspaceSlug } from '../api/scrum-api';
import { useScrumBoardData } from '../hooks/useScrumBoardData';
import ScrumBacklogView from '../components/ScrumBacklogView';
import ScrumMetricsView from '../components/ScrumMetricsView';
import ScrumActiveSprintView from '../components/ScrumActiveSprintView';
import BoardShareModal from '../../shared/BoardShareModal';
import CloseSprintModal from '../components/modals/CloseSprintModal';
import SprintReviewModal from '../components/modals/SprintReviewModal';
import type { RolloverTarget } from '../api/scrum-api';
import { intersectActivitiesByIds } from '../../shared/lib/intersectActivitiesByIds';
import { useDebouncedFtsIdSet } from '../../../search/hooks/useDebouncedFtsIdSet';
import { useActivityUpdatedSync } from '../../../activities/hooks/useActivityUpdatedSync';
import {
  defaultScrumTabSlug,
  scrumTabSlugToViewMode,
  viewModeToTabSlug,
} from '../lib/scrum-board-url';
import { useBoardActivityToolbarActions } from '../../hooks/useBoardActivityToolbarActions';
import {
  filterScrumTasksByToolbar,
  hasScrumToolbarTaskFilters,
} from '../lib/scrum-assignee-filters';
import { NgLoading } from '../../../../shared/loading';

function csv(values: string[]) {
  return values.filter(Boolean).join(',');
}

function qsCsvList(raw: string | null): string[] {
  return (raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

type Board = {
  id: string;
  name: string;
  type: string;
  workspaceId: string;
  columns: Array<{
    id: string;
    name: string;
    orderIndex: number;
    statusMapping: string[];
    wipLimit?: number | null;
    color?: string | null;
  }>;
};

type Activity = {
  id: string;
  key: string;
  summary: string;
  rank?: string | null;
  activityType: { key: string; name: string };
  currentStatus: { id: string; key: string; name: string; category: string };
  assignee?: { id: string; email: string; fullName?: string } | null;
  reporter: { id: string; email: string; fullName?: string };
  /** @deprecated prefer priorityOption */
  priority?: number | null;
  priorityOption?: { id: string; key?: string; name: string; color?: string | null; weight?: number | null } | null;
  updatedAt: string;
  createdAt: string;
};

type ActivityStatus = { id: string; key: string; name: string; category: string; color?: string };

const SPLIT_PANEL_MIN_WIDTH_PX = 960;

type Props = {
  workspaceId: string;
  boardId: string;
  initialBoard: Board;
};

export default function ScrumBoard({ workspaceId, boardId, initialBoard }: Props) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<ScrumViewMode>('backlog');
  const tabInitializedRef = useRef(false);
  const [board, setBoard] = useState<Board>(initialBoard);
  const [workspaceSlug, setWorkspaceSlug] = useState('');
  const boardToolbarTitle = formatBoardToolbarTitle(workspaceSlug, board.name);
  const [reviewSprint, setReviewSprint] = useState<ScrumSprint | null>(null);
  const [closeSprintState, setCloseSprintState] = useState<{
    sprint: ScrumSprint;
    rollover: 'next' | 'backlog';
  } | null>(null);
  const [closeSaving, setCloseSaving] = useState(false);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [workspaceStatuses, setWorkspaceStatuses] = useState<ActivityStatus[]>([]);
  const [validStatuses, setValidStatuses] = useState<Record<string, ActivityStatus[]>>({});
  const [sortBy, setSortBy] = useState<SortOption>('rank');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [draggedActivity, setDraggedActivity] = useState<Activity | null>(null);
  const [rankDropIndicator, setRankDropIndicator] = useState<RankDropIndicator>(null);
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [meId, setMeId] = useState<string | null>(() => getCurrentUser()?.id ?? null);
  const [catalogUsers, setCatalogUsers] = useState<UserSelectorOption[]>([]);
  const [catalogTypes, setCatalogTypes] = useState<ActivityTypeTagOption[]>([]);
  const [catalogStatuses, setCatalogStatuses] = useState<StatusTagOption[]>([]);
  const [searchOptionsLoading, setSearchOptionsLoading] = useState(true);
  const [boardActivityFilter, setBoardActivityFilter] = useState('');
  const [debouncedBacklogSearch, setDebouncedBacklogSearch] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedBacklogSearch(boardActivityFilter.trim()), 300);
    return () => window.clearTimeout(t);
  }, [boardActivityFilter]);

  const [filterAssigneeIds, setFilterAssigneeIds] = useState<string[]>([]);
  const [filterReporterIds, setFilterReporterIds] = useState<string[]>([]);
  const [filterTypeKeys, setFilterTypeKeys] = useState<string[]>([]);
  const [filterStatusKeys, setFilterStatusKeys] = useState<string[]>([]);

  const resolvedAssigneeFilter = useMemo(
    () => resolveViewerTokensInIdList(filterAssigneeIds, meId),
    [filterAssigneeIds, meId],
  );
  const resolvedReporterFilter = useMemo(
    () => resolveViewerTokensInIdList(filterReporterIds, meId),
    [filterReporterIds, meId],
  );

  const { idSet: ftsIdSet } = useDebouncedFtsIdSet({
    workspaceId,
    q: boardActivityFilter,
    assigneeIds: resolvedAssigneeFilter,
    reporterIds: resolvedReporterFilter,
    typeKeys: filterTypeKeys,
    statusKeys: filterStatusKeys,
  });

  const scrum = useScrumBoardData(boardId, workspaceId, {
    backlogSearch: debouncedBacklogSearch,
    toolbarAssigneeIds: resolvedAssigneeFilter,
  });

  const fetchActivities = async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const token = getToken();
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
      const response = await fetch(`${base}/api/workspaces/${workspaceId}/activities?listMode=flat&limit=1000`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setActivities(data.items ?? data.activities ?? []);
      }
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  };

  const refreshFromDetailPanel = useCallback(() => {
    void scrum.refresh();
    void fetchActivities({ silent: true });
  }, [scrum.refresh, workspaceId]);

  useActivityUpdatedSync(refreshFromDetailPanel);

  const { widthPx: detailPanelWidthPx, onWidthChange: onDetailWidthChange, onWidthCommit: onDetailWidthCommit } =
    useActivityDetailPanelWidth();

  const [useSplitDetailPanel, setUseSplitDetailPanel] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= SPLIT_PANEL_MIN_WIDTH_PX
  );

  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${SPLIT_PANEL_MIN_WIDTH_PX}px)`);
    const onChange = () => setUseSplitDetailPanel(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onIdentity = () => setMeId(getCurrentUser()?.id ?? null);
    window.addEventListener(IDENTITY_USER_UPDATED_EVENT, onIdentity);
    return () => window.removeEventListener(IDENTITY_USER_UPDATED_EVENT, onIdentity);
  }, []);

  const updateBoardSearchParams = useCallback(
    (patch: Partial<{ q: string; assigneeIds: string[]; reporterIds: string[]; typeKeys: string[]; statusKeys: string[]; tab: string }>) => {
      setSearchParams((prev) => {
        const n = new URLSearchParams(prev);
        const applyArr = (key: 'assigneeIds' | 'reporterIds' | 'typeKeys' | 'statusKeys', arr: string[] | undefined) => {
          if (arr === undefined) return;
          if (arr.length > 0) n.set(key, csv(arr));
          else n.delete(key);
        };
        if (patch.q !== undefined) {
          if (patch.q.trim()) n.set('q', patch.q.trim());
          else n.delete('q');
        }
        if (patch.tab !== undefined) {
          if (patch.tab) n.set('tab', patch.tab);
          else n.delete('tab');
        }
        applyArr('assigneeIds', patch.assigneeIds);
        applyArr('reporterIds', patch.reporterIds);
        applyArr('typeKeys', patch.typeKeys);
        applyArr('statusKeys', patch.statusKeys);
        return n;
      }, { replace: true });
    },
    [setSearchParams],
  );

  const setScrumViewMode = useCallback(
    (mode: ScrumViewMode) => {
      setViewMode(mode);
      updateBoardSearchParams({ tab: viewModeToTabSlug(mode) });
    },
    [updateBoardSearchParams],
  );

  const clearBoardFilters = useCallback(() => {
    setBoardActivityFilter('');
    setFilterAssigneeIds([]);
    setFilterReporterIds([]);
    setFilterTypeKeys([]);
    setFilterStatusKeys([]);
    updateBoardSearchParams({
      q: '',
      assigneeIds: [],
      reporterIds: [],
      typeKeys: [],
      statusKeys: [],
    });
  }, [updateBoardSearchParams]);

  const toggleToolbarAssigneeFilter = useCallback(
    (userId: string) => {
      setFilterAssigneeIds((current) => {
        const next = current.includes(userId)
          ? current.filter((id) => id !== userId)
          : [...current, userId];
        updateBoardSearchParams({ assigneeIds: next });
        return next;
      });
    },
    [updateBoardSearchParams],
  );

  const hasActiveFilters =
    boardActivityFilter.trim().length > 0 ||
    filterAssigneeIds.length > 0 ||
    filterReporterIds.length > 0 ||
    filterTypeKeys.length > 0 ||
    filterStatusKeys.length > 0;

  useEffect(() => {
    tabInitializedRef.current = false;
  }, [boardId]);

  useEffect(() => {
    const fromUrl = scrumTabSlugToViewMode(searchParams.get('tab'));
    if (fromUrl) {
      setViewMode(fromUrl);
      tabInitializedRef.current = true;
      return;
    }
    if (scrum.loading || tabInitializedRef.current) return;
    const defaultMode = scrum.activeSprint ? 'activeSprint' : 'backlog';
    setViewMode(defaultMode);
    tabInitializedRef.current = true;
    updateBoardSearchParams({ tab: defaultScrumTabSlug(Boolean(scrum.activeSprint)) });
  }, [searchParams, scrum.activeSprint, scrum.loading, updateBoardSearchParams]);

  useEffect(() => {
    setBoardActivityFilter(searchParams.get('q') ?? '');
    setFilterAssigneeIds(qsCsvList(searchParams.get('assigneeIds')));
    setFilterReporterIds(qsCsvList(searchParams.get('reporterIds')));
    setFilterTypeKeys(qsCsvList(searchParams.get('typeKeys')));
    setFilterStatusKeys(qsCsvList(searchParams.get('statusKeys')));
  }, [searchParams]);

  const fetchBoardFilterOptions = async () => {
    setSearchOptionsLoading(true);
    try {
      const token = getToken();
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
      const { users, types, statuses, workflowStatuses } = await fetchBoardToolbarFilterOptions(base, workspaceId, token);
      setCatalogUsers(users);
      setCatalogTypes(types);
      setCatalogStatuses(statuses);
      setWorkspaceStatuses(workflowStatusesForBoardColumns(workflowStatuses));
    } catch (e) {
      console.error('Failed to load board filter options:', e);
      setCatalogUsers([]);
      setCatalogTypes([]);
      setCatalogStatuses([]);
    } finally {
      setSearchOptionsLoading(false);
    }
  };

  useEffect(() => {
    void fetchBoardFilterOptions();
    fetchActivities();
    void fetchWorkspaceSlug(workspaceId).then(setWorkspaceSlug).catch(console.error);
  }, [workspaceId, boardId]);

  const getValidTransitions = async (activityId: string) => {
    const token = getToken();
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
    try {
      const response = await fetch(`${base}/api/activities/${activityId}/valid-transitions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setValidStatuses((prev) => ({ ...prev, [activityId]: data.validStatuses || [] }));
        return data.validStatuses || [];
      }
    } catch (e) {
      console.error(e);
    }
    return [];
  };

  const dndHandlers = createDndHandlers({
    activities,
    board: board as any,
    workspaceStatuses,
    validStatuses,
    sortBy,
    setDraggedActivity,
    setActivities,
    setRankDropIndicator,
    getValidTransitions,
    fetchActivities: (opts) => void fetchActivities(opts),
  });

  const displayActivities = useMemo(() => {
    let list = activities;
    if (resolvedAssigneeFilter.length > 0) {
      list = list.filter((a) => a.assignee && resolvedAssigneeFilter.includes(a.assignee.id));
    }
    if (resolvedReporterFilter.length > 0) {
      list = list.filter((a) => resolvedReporterFilter.includes(a.reporter.id));
    }
    if (filterTypeKeys.length > 0) {
      list = list.filter((a) => filterTypeKeys.includes(a.activityType.key));
    }
    if (filterStatusKeys.length > 0) {
      list = list.filter((a) => filterStatusKeys.includes(a.currentStatus.key));
    }
    list = intersectActivitiesByIds(list, ftsIdSet);
    return sortActivities(list as Activity[], sortBy);
  }, [
    activities,
    ftsIdSet,
    resolvedAssigneeFilter,
    resolvedReporterFilter,
    filterTypeKeys,
    filterStatusKeys,
    sortBy,
  ]);

  const toolbarTaskFilters = useMemo(
    () => ({
      reporterIds: resolvedReporterFilter,
      typeKeys: filterTypeKeys,
      statusKeys: filterStatusKeys,
    }),
    [resolvedReporterFilter, filterTypeKeys, filterStatusKeys],
  );

  const clientToolbarTaskFiltersActive = hasScrumToolbarTaskFilters(toolbarTaskFilters);

  const filteredBacklogTasks = useMemo(
    () => filterScrumTasksByToolbar(scrum.backlogTasks, toolbarTaskFilters),
    [scrum.backlogTasks, toolbarTaskFilters],
  );

  const filteredSprintColumnTasks = useMemo(
    () => filterScrumTasksByToolbar(scrum.sprintTasks, toolbarTaskFilters),
    [scrum.sprintTasks, toolbarTaskFilters],
  );

  const activeSprintActivityIds = useMemo(
    () => new Set(scrum.sprintTasks.map((t) => t.id)),
    [scrum.sprintTasks],
  );

  const sprintActivities = useMemo(() => {
    if (!scrum.activeSprint) return [];
    return displayActivities.filter((a) => activeSprintActivityIds.has(a.id));
  }, [displayActivities, activeSprintActivityIds, scrum.activeSprint]);

  const refreshSprintBoard = useCallback(async () => {
    await fetchActivities({ silent: true });
    await scrum.refresh();
  }, [scrum.refresh, workspaceId]);

  const boardActions = useBoardActivityToolbarActions({
    workspaceId,
    visibleActivities: sprintActivities,
    onAfterArchive: refreshSprintBoard,
    onAfterClone: refreshSprintBoard,
    onAfterMove: refreshSprintBoard,
    onAfterStatus: refreshSprintBoard,
  });

  const backlogToolbarActivities = useMemo(
    () =>
      [...filteredBacklogTasks, ...filteredSprintColumnTasks].map((t) => ({
        id: t.id,
        summary: t.title,
        description: t.description,
        activityType: t.activityTypeKey
          ? { key: t.activityTypeKey, name: t.activityTypeKey }
          : undefined,
      })),
    [filteredBacklogTasks, filteredSprintColumnTasks],
  );

  const backlogBoardActions = useBoardActivityToolbarActions({
    workspaceId,
    visibleActivities: backlogToolbarActivities,
    onAfterArchive: refreshSprintBoard,
    onAfterClone: refreshSprintBoard,
    onAfterMove: refreshSprintBoard,
    onAfterStatus: refreshSprintBoard,
  });

  const scrumToolbarExtra =
    viewMode === 'activeSprint'
      ? boardActions.toolbarExtra
      : viewMode === 'backlog'
        ? backlogBoardActions.toolbarExtra
        : undefined;

  const toolbar = (
    <KanbanToolbar
      boardName={boardToolbarTitle}
      sortBy={sortBy}
      showSortMenu={showSortMenu}
      onBack={() => navigate(`/workspaces/${workspaceId}`)}
      onSortChange={(s) => {
        setSortBy(s);
        setShowSortMenu(false);
      }}
      onToggleSortMenu={() => setShowSortMenu(!showSortMenu)}
      onCloseSortMenu={() => setShowSortMenu(false)}
      onSettings={() => setShowSettings(true)}
      onShare={() => setShowShare(true)}
      boardActivityFilter={boardActivityFilter}
      onBoardActivityFilterChange={(v) => {
        setBoardActivityFilter(v);
        updateBoardSearchParams({ q: v });
      }}
      filterUsers={catalogUsers}
      filterTypes={catalogTypes}
      filterStatuses={catalogStatuses}
      optionsLoading={searchOptionsLoading}
      filterAssigneeIds={filterAssigneeIds}
      onFilterAssigneeIdsChange={(ids) => {
        setFilterAssigneeIds(ids);
        updateBoardSearchParams({ assigneeIds: ids });
      }}
      filterReporterIds={filterReporterIds}
      onFilterReporterIdsChange={(ids) => {
        setFilterReporterIds(ids);
        updateBoardSearchParams({ reporterIds: ids });
      }}
      filterTypeKeys={filterTypeKeys}
      onFilterTypeKeysChange={(keys) => {
        setFilterTypeKeys(keys);
        updateBoardSearchParams({ typeKeys: keys });
      }}
      filterStatusKeys={filterStatusKeys}
      onFilterStatusKeysChange={(keys) => {
        setFilterStatusKeys(keys);
        updateBoardSearchParams({ statusKeys: keys });
      }}
      showMyselfFilterOption
      toolbarExtra={scrumToolbarExtra}
      scrumViewMode={viewMode}
      onScrumViewModeChange={setScrumViewMode}
      showCompleteSprint={Boolean(scrum.activeSprint)}
      onCompleteSprint={() => {
        if (scrum.activeSprint) setReviewSprint(scrum.activeSprint);
      }}
      hasActiveFilters={hasActiveFilters}
      onClearFilters={clearBoardFilters}
      onRefresh={() => {
        void refreshSprintBoard();
      }}
      onOpenInSearch={() => {
        const params = new URLSearchParams();
        params.set('workspaceIds', workspaceId);
        if (boardActivityFilter.trim()) params.set('q', boardActivityFilter.trim());
        if (filterAssigneeIds.length) params.set('assigneeIds', csv(filterAssigneeIds));
        navigate(`/home/search?${params.toString()}`);
      }}
    />
  );

  let body: ReactNode;
  if (loading && activities.length === 0 && viewMode === 'activeSprint') {
    body = <NgLoading variant="skeleton" layout="kanban" label="Loading activities…" />;
  } else if (viewMode === 'backlog') {
    body = scrum.loading ? (
      <NgLoading variant="skeleton" layout="scrum-backlog" label="Loading backlog…" />
    ) : (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'row', overflow: 'hidden' }}>
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <ScrumBacklogView
            boardName={board.name}
            sprints={scrum.sprints}
            backlogTasks={filteredBacklogTasks}
            sprintTasks={filteredSprintColumnTasks}
            team={scrum.team}
            activeSprint={scrum.activeSprint}
            planningSprint={scrum.planningSprint}
            onAddToSprint={scrum.addToSprint}
            onRemoveFromSprint={scrum.removeFromSprint}
            onCreatePlannedSprint={(data, activityIds) =>
              scrum.createPlannedSprint(
                {
                  name: data.name,
                  goal: data.goal,
                  startDate: data.startDate,
                  endDate: data.endDate,
                },
                activityIds,
              )
            }
            onStartSprint={async (data) => {
              await scrum.startSprint(data);
              setScrumViewMode('activeSprint');
            }}
            onDeletePlannedSprint={() => scrum.deletePlannedSprint()}
            onCloseWithReview={(s) => setReviewSprint(s)}
            workspaceId={workspaceId}
            storyPointsFieldId={scrum.storyPointsFieldId}
            assigneePickerUsers={scrum.assigneePickerUsers}
            onTaskUpdated={() => void scrum.refresh()}
            selectedActivityId={expandedActivityId}
            onActivityClick={setExpandedActivityId}
            backlogPagination={{
              visibleCount: filteredBacklogTasks.length,
              total: clientToolbarTaskFiltersActive ? filteredBacklogTasks.length : scrum.backlog.total,
              hasMore: scrum.backlog.hasMore,
              loadingMore: scrum.backlog.loadingMore,
              onLoadMore: scrum.backlog.loadMore,
            }}
            sprintActivityTotal={
              clientToolbarTaskFiltersActive ? filteredSprintColumnTasks.length : scrum.sprint.total
            }
            sprintLoading={scrum.sprint.loading}
            assigneeFilterIds={filterAssigneeIds}
            onToggleAssigneeFilter={toggleToolbarAssigneeFilter}
            isTaskSelected={backlogBoardActions.boardSelection.isSelected}
            onTaskSelectionToggle={backlogBoardActions.boardSelection.toggle}
            onClearTaskSelection={backlogBoardActions.boardSelection.clear}
          />
        </div>
        {useSplitDetailPanel && expandedActivityId && (
          <div style={{ width: detailPanelWidthPx, flexShrink: 0, minHeight: 0, position: 'relative' }}>
            <ActivityDetailResizeHandle widthPx={detailPanelWidthPx} onWidthChange={onDetailWidthChange} onWidthCommit={onDetailWidthCommit} />
            <ActivityDetailPanel
              activityId={expandedActivityId}
              boardId={boardId}
              onClose={() => setExpandedActivityId(null)}
              onExpand={(key) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
            />
          </div>
        )}
      </div>
    );
  } else if (viewMode === 'metrics') {
    body = (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'row', overflow: 'hidden' }}>
        <ScrumMetricsView
          boardId={boardId}
          sprints={scrum.sprints}
          team={scrum.team}
          workspaceId={workspaceId}
          storyPointsFieldId={scrum.storyPointsFieldId}
          assigneePickerUsers={scrum.assigneePickerUsers}
          selectedActivityId={expandedActivityId}
          onActivityClick={setExpandedActivityId}
        />
        {useSplitDetailPanel && expandedActivityId && (
          <div style={{ width: detailPanelWidthPx, flexShrink: 0, minHeight: 0, position: 'relative' }}>
            <ActivityDetailResizeHandle widthPx={detailPanelWidthPx} onWidthChange={onDetailWidthChange} onWidthCommit={onDetailWidthCommit} />
            <ActivityDetailPanel
              activityId={expandedActivityId}
              boardId={boardId}
              onClose={() => setExpandedActivityId(null)}
              onExpand={(key) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
            />
          </div>
        )}
      </div>
    );
  } else {
    body = (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'row', overflow: 'hidden' }}>
        <ScrumActiveSprintView
          columns={board.columns || []}
          activities={sprintActivities}
          workspaceStatuses={workspaceStatuses}
          validStatuses={validStatuses}
          draggedActivity={draggedActivity}
          selectedActivityId={expandedActivityId}
          onActivityClick={setExpandedActivityId}
          dndHandlers={dndHandlers}
          rankDropIndicator={rankDropIndicator}
          showCardCheckboxes
          isCardSelected={boardActions.boardSelection.isSelected}
          onCardSelectionChange={boardActions.boardSelection.toggle}
          getColumnSelectState={boardActions.boardSelection.getColumnSelectState}
          onColumnSelectAll={boardActions.boardSelection.toggleColumn}
        />
        {useSplitDetailPanel && expandedActivityId && (
          <div style={{ width: detailPanelWidthPx, flexShrink: 0, minHeight: 0, position: 'relative' }}>
            <ActivityDetailResizeHandle widthPx={detailPanelWidthPx} onWidthChange={onDetailWidthChange} onWidthCommit={onDetailWidthCommit} />
            <ActivityDetailPanel
              activityId={expandedActivityId}
              boardId={boardId}
              onClose={() => setExpandedActivityId(null)}
              onExpand={(key) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <BoardLayoutShell toolbar={toolbar}>
        {body}
      </BoardLayoutShell>
      {viewMode === 'activeSprint' ? boardActions.modals : viewMode === 'backlog' ? backlogBoardActions.modals : null}
      {expandedActivityId && !useSplitDetailPanel && (
        <ActivityDetailModal
          activityId={expandedActivityId}
          boardId={boardId}
          onClose={() => setExpandedActivityId(null)}
          onExpand={(key) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
        />
      )}
      {showShare && (
        <BoardShareModal
          boardId={boardId}
          boardName={board.name}
          users={catalogUsers}
          onClose={() => setShowShare(false)}
        />
      )}
      {showSettings && (
        <BoardSettingsModal
          board={board as any}
          workspaceStatuses={workspaceStatuses}
          onClose={() => setShowSettings(false)}
          onBoardUpdated={() => {
            setShowSettings(false);
            const token = getToken();
            const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
            fetch(`${base}/api/boards/${boardId}`, { headers: { Authorization: `Bearer ${token}` } })
              .then((r) => r.json())
              .then(setBoard)
              .catch(console.error);
          }}
        />
      )}
      {reviewSprint && (
        <SprintReviewModal
          sprint={reviewSprint}
          tasks={[...scrum.backlogTasks, ...scrum.sprintTasks]}
          team={scrum.team}
          onClose={() => setReviewSprint(null)}
          onSkipToClose={(rollover) => {
            setCloseSprintState({ sprint: reviewSprint, rollover });
            setReviewSprint(null);
          }}
          onCompleteCeremony={async (rollover) => {
            const target: RolloverTarget = rollover === 'next' ? 'NEXT_SPRINT' : 'BACKLOG';
            await scrum.completeSprint(reviewSprint.id, target, true);
            setReviewSprint(null);
          }}
        />
      )}
      {closeSprintState && (
        <CloseSprintModal
          sprint={closeSprintState.sprint}
          tasks={scrum.sprintTasks}
          team={scrum.team}
          rolloverTarget={closeSprintState.rollover === 'next' ? 'NEXT_SPRINT' : 'BACKLOG'}
          saving={closeSaving}
          onClose={() => setCloseSprintState(null)}
          onConfirmClose={async () => {
            setCloseSaving(true);
            try {
              const target: RolloverTarget =
                closeSprintState.rollover === 'next' ? 'NEXT_SPRINT' : 'BACKLOG';
              await scrum.completeSprint(closeSprintState.sprint.id, target, false);
              setCloseSprintState(null);
            } finally {
              setCloseSaving(false);
            }
          }}
        />
      )}
    </>
  );
}
