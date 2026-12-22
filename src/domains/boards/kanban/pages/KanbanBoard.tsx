import { activityHref } from '../../../../shared/routing/readable-path';
import { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  DragOverlay,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import ActivityCard from '../components/ActivityCard';
import BoardColumnHeader from '../components/BoardColumnHeader';
import ActivityDetailModal from '../../../activities/components/ActivityDetailModal';
import ActivityDetailOverlay from '../../../activities/components/ActivityDetailOverlay';
import { useCloseDetailOnLocationChange } from '../../../activities/hooks/useCloseDetailOnLocationChange';
import { useSharedBoardClock } from '../../../activities/components/time/useSharedBoardClock';
import ColumnConfigModal from '../components/ColumnConfigModal';
import BoardSettingsModal from '../components/BoardSettingsModal';
import KanbanToolbar from '../components/KanbanToolbar';
import type { ColumnSelectState } from '../../hooks/useBoardActivitySelection';
import ComingSoonSurface from '../../../../shared/components/ComingSoonSurface';
import ScrumBoard from '../../scrum/pages/ScrumBoard';
import BoardLayoutShell from '../../shared/layouts/BoardLayoutShell';
import { fetchBoardToolbarFilterOptions, workflowStatusesForBoardColumns } from '../../shared/board-toolbar-filter-options';
import { formatBoardToolbarTitle } from '../../shared/board-display';
import { resolveBoardColumnColor } from '../../shared/board-column-colors';
import { BOARD_TYPE_CATALOG, getBoardIconComponent } from '../../shared/boardTypeCatalog';
import { getCurrentUser, getToken, IDENTITY_USER_UPDATED_EVENT } from '../../../../shared/lib/auth';
import { resolveViewerTokensInIdList } from '../../../../shared/lib/viewer-user-filter';
import type { UserSelectorOption } from '../../../../shared/components/UserSelector';
import type { ActivityTypeTagOption } from '../../../../shared/components/ActivityTypeTagSelector';
import type { StatusTagOption } from '../../../../shared/components/StatusTagSelector';
import {
  SortOption,
  getActivitiesForColumn,
  isColumnExceeded,
  createDndHandlers,
  sortActivities,
  type RankDropIndicator,
} from '../lib/kanban-dnd';
import useMediaQuery from '../../../../shared/hooks/useMediaQuery';
import { DETAIL_SPLIT_MEDIA_QUERY } from '../../../../shared/lib/viewportBreakpoints';
import { NgLoading } from '../../../../shared/loading';
import { intersectActivitiesByIds } from '../../shared/lib/intersectActivitiesByIds';
import { useDebouncedFtsIdSet } from '../../../search/hooks/useDebouncedFtsIdSet';
import { useActivityUpdatedSync } from '../../../activities/hooks/useActivityUpdatedSync';
import { useBoardActivityToolbarActions } from '../../hooks/useBoardActivityToolbarActions';
import { showNotice } from '../../../../shared/components/notice';
import { useWorkspaceCapabilities } from '../../../../shared/capabilities/useWorkspaceCapabilities';
import { deriveActivityPermissions } from '../../../../shared/capabilities/activity-permissions';
import {
  KANBAN_DRAG_INVALID_BG,
  KANBAN_DRAG_VALID_BG,
  KANBAN_DRAG_VALID_BORDER,
  KANBAN_DRAG_ZONE_BG,
  KANBAN_DRAG_ZONE_BORDER,
  KANBAN_DRAG_ZONE_OVER_BG,
  KANBAN_DRAG_ZONE_OVER_BORDER,
} from '../../../../shared/components/kanban';
import { getRuntimeApiBase } from '../../../../shared/lib/runtime-api-base';
import { useWorkspaceRouteIds } from '../../../../shared/routing/workspace-route';

function csv(values: string[]) {
  return values.filter(Boolean).join(',');
}

function qsCsvList(raw: string | null): string[] {
  return (raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: string;
  color?: string;
};

type Activity = {
  id: string;
  key: string;
  summary: string;
  rank?: string | null;
  activityType: { key: string; name: string; icon?: string; color?: string };
  currentStatus: { id: string; key: string; name: string; color?: string; category: string };
  assignee?: { id: string; email: string; fullName?: string; avatarFileId?: string | null } | null;
  reporter: { id: string; email: string; fullName?: string; avatarFileId?: string | null };
  /** @deprecated prefer priorityOption */
  priority?: number | null;
  priorityOption?: { id: string; key?: string; name: string; color?: string | null; weight?: number | null } | null;
  updatedAt: string;
  createdAt: string;
  spentDirectMinutes?: number | null;
  spentChildrenMinutes?: number | null;
  activeSessionStartedAt?: string | null;
};

type BoardColumn = {
  id: string;
  name: string;
  orderIndex: number;
  statusMapping: string[];
  wipLimit?: number | null;
  maxLimit?: number | null;
  color?: string | null;
};

type Board = {
  id: string;
  name: string;
  type: string;
  workspaceId: string;
  configuration: any;
  columns: BoardColumn[];
};

export default function KanbanBoard({renderQueue}:{renderQueue?:(id:string,name:string,config:{portalId:string;filter:string;sort:string;columns:string[]})=>React.ReactNode}) {
  const { workspaceId, workspacePath, boardId } = useWorkspaceRouteIds();
  const { caps, loading: capsLoading } = useWorkspaceCapabilities(workspaceId);
  const boardPermissions = useMemo(
    () =>
      deriveActivityPermissions(capsLoading ? undefined : caps, {
        workspaceArchived: caps?.lifecycleStatus === 'ARCHIVED',
      }),
    [caps, capsLoading],
  );
  const canDragCard = boardPermissions.canEdit || boardPermissions.canTransition;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [meId, setMeId] = useState<string | null>(() => getCurrentUser()?.id ?? null);
  const [loading, setLoading] = useState(true);
  const [board, setBoard] = useState<Board | null>(null);
  const [workspaceSlug, setWorkspaceSlug] = useState('');
  const [activities, setActivities] = useState<Activity[]>([]);
  const hasLiveSession = useMemo(
    () => activities.some((a) => Boolean(a.activeSessionStartedAt)),
    [activities],
  );
  const nowMs = useSharedBoardClock(hasLiveSession);
  const [validStatuses, setValidStatuses] = useState<Record<string, ActivityStatus[]>>({});
  const [workspaceStatuses, setWorkspaceStatuses] = useState<ActivityStatus[]>([]);
  const [sortBy, setSortBy] = useState<SortOption>('rank');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [draggedActivity, setDraggedActivity] = useState<Activity | null>(null);
  const [rankDropIndicator, setRankDropIndicator] = useState<RankDropIndicator>(null);
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState<string | false | { type: 'column'; column: BoardColumn }>(false);
  /** Shared with Kanban toolbar selectors and Share modal — workspace-scoped (NG-604 Ph7). */
  const [catalogUsers, setCatalogUsers] = useState<UserSelectorOption[]>([]);
  const [catalogTypes, setCatalogTypes] = useState<ActivityTypeTagOption[]>([]);
  const [catalogStatuses, setCatalogStatuses] = useState<StatusTagOption[]>([]);
  const [searchOptionsLoading, setSearchOptionsLoading] = useState(true);
  const [boardActivityFilter, setBoardActivityFilter] = useState('');
  const [filterAssigneeIds, setFilterAssigneeIds] = useState<string[]>([]);
  const [filterReporterIds, setFilterReporterIds] = useState<string[]>([]);
  const [filterTypeKeys, setFilterTypeKeys] = useState<string[]>([]);
  const [filterStatusKeys, setFilterStatusKeys] = useState<string[]>([]);
  const useOverlayPanel = useMediaQuery(DETAIL_SPLIT_MEDIA_QUERY);
  const closeDetail = useCallback(() => setExpandedActivityId(null), []);
  useCloseDetailOnLocationChange(closeDetail);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  useEffect(() => {
    const onIdentity = () => setMeId(getCurrentUser()?.id ?? null);
    onIdentity();
    window.addEventListener(IDENTITY_USER_UPDATED_EVENT, onIdentity);
    return () => window.removeEventListener(IDENTITY_USER_UPDATED_EVENT, onIdentity);
  }, []);

  const updateBoardSearchParams = useCallback(
    (patch: Partial<{ q: string; assigneeIds: string[]; reporterIds: string[]; typeKeys: string[]; statusKeys: string[] }>) => {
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
        applyArr('assigneeIds', patch.assigneeIds);
        applyArr('reporterIds', patch.reporterIds);
        applyArr('typeKeys', patch.typeKeys);
        applyArr('statusKeys', patch.statusKeys);
        n.delete('assignee');
        n.delete('reporter');
        return n;
      }, { replace: true });
    },
    [setSearchParams]
  );

  useEffect(() => {
    if (!workspaceId || !boardId) return;
    setBoardActivityFilter(searchParams.get('q') ?? '');
    setFilterAssigneeIds(qsCsvList(searchParams.get('assigneeIds')));
    setFilterReporterIds(qsCsvList(searchParams.get('reporterIds')));
    setFilterTypeKeys(qsCsvList(searchParams.get('typeKeys')));
    setFilterStatusKeys(qsCsvList(searchParams.get('statusKeys')));
  }, [searchParams, workspaceId, boardId]);

  useEffect(() => {
    if (workspaceId && boardId) {
      fetchBoard();
      fetchActivities();
      fetchBoardFilterOptions();
      const token = getToken();
      const base = getRuntimeApiBase();
      fetch(`${base}/api/workspaces/${workspaceId}`, { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((ws) => setWorkspaceSlug(ws?.slug ?? ''))
        .catch(console.error);
    }
  }, [workspaceId, boardId]);

  const fetchBoardFilterOptions = async () => {
    if (!workspaceId) return;
    setSearchOptionsLoading(true);
    try {
      const token = getToken();
      const base = getRuntimeApiBase();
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

  const fetchBoard = async () => {
    try {
      const token = getToken();
      const base = getRuntimeApiBase();
      const response = await fetch(`${base}/api/boards/${boardId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setBoard(data);
      }
    } catch (error) {
      console.error('Failed to fetch board:', error);
    }
  };

  const fetchActivities = async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const token = getToken();
      const base = getRuntimeApiBase();
      const response = await fetch(`${base}/api/boards/${boardId}/activities?limit=5000`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        const rows = (data.items ?? data.activities ?? []) as Activity[];
        setActivities(sortActivities(rows, sortBy));
      }
    } catch (error) {
      console.error('Failed to fetch activities:', error);
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  };

  const refreshFromDetailPanel = useCallback(() => {
    void fetchActivities({ silent: true });
  }, [boardId, sortBy]);

  useActivityUpdatedSync(refreshFromDetailPanel);

  useEffect(() => {
    fetchActivities();
  }, [sortBy]);

  const getValidTransitions = async (activityId: string) => {
    const token = getToken();
    const base = getRuntimeApiBase();
    try {
      const response = await fetch(`${base}/api/activities/${activityId}/valid-transitions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setValidStatuses((prev) => ({ ...prev, [activityId]: data.validStatuses || [] }));
        return data.validStatuses || [];
      }
    } catch (error) {
      console.error('Failed to fetch valid transitions:', error);
    }
    return [];
  };

  const dndHandlers = createDndHandlers({
    activities,
    board,
    workspaceStatuses,
    validStatuses,
    sortBy,
    setDraggedActivity,
    setActivities,
    setRankDropIndicator,
    getValidTransitions,
    fetchActivities,
  });

  const resolvedAssigneeFilter = useMemo(
    () => resolveViewerTokensInIdList(filterAssigneeIds, meId),
    [filterAssigneeIds, meId]
  );
  const resolvedReporterFilter = useMemo(
    () => resolveViewerTokensInIdList(filterReporterIds, meId),
    [filterReporterIds, meId]
  );

  const { idSet: ftsIdSet } = useDebouncedFtsIdSet({
    workspaceId,
    q: boardActivityFilter,
    assigneeIds: resolvedAssigneeFilter,
    reporterIds: resolvedReporterFilter,
    typeKeys: filterTypeKeys,
    statusKeys: filterStatusKeys,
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
    return intersectActivitiesByIds(list, ftsIdSet);
  }, [
    activities,
    ftsIdSet,
    resolvedAssigneeFilter,
    resolvedReporterFilter,
    filterTypeKeys,
    filterStatusKeys,
  ]);

  const boardActions = useBoardActivityToolbarActions({
    workspaceId: workspaceId!,
    visibleActivities: displayActivities,
    onAfterArchive: () => fetchBoard(),
    onAfterClone: () => fetchBoard(),
    onAfterMove: () => fetchBoard(),
    onAfterStatus: () => {
      void fetchBoard();
      void fetchActivities();
    },
  });
  const boardSelection = boardActions.boardSelection;

  if (loading && !board) {
    return <NgLoading variant="skeleton" layout="kanban" label="Loading board…" />;
  }

  if (!board) {
    return (
      <div style={{ padding: '24px' }}>
        <p>Board not found</p>
      </div>
    );
  }

  if (board.type === 'QUEUE') return <>{renderQueue?.(board.id,board.name,board.configuration)}</>;
  if (board.type === 'SCRUM') {
    return <ScrumBoard workspaceId={workspaceId!} boardId={boardId!} initialBoard={board} />;
  }

  if (board.type !== 'KANBAN') {
    const catalog = BOARD_TYPE_CATALOG.find((t) => t.key === board.type);
    const Icon = getBoardIconComponent(board.type);
    const typeName = catalog?.name ?? board.type;
    return (
      <ComingSoonSurface
        icon={Icon}
        title={`${typeName} board`}
        description={`The ${typeName} board experience is not available yet. You can keep this board in the workspace — full runtime follows the product roadmap (see MOBA / multi-board plans).`}
      />
    );
  }

  const sortedColumns = [...board.columns].sort((a, b) => a.orderIndex - b.orderIndex);

  return (
    <BoardLayoutShell
      toolbar={
        <KanbanToolbar
          boardName={formatBoardToolbarTitle(workspaceSlug, board.name)}
          sortBy={sortBy}
          showSortMenu={showSortMenu}
          onBack={() => navigate(workspacePath)}
          onSortChange={(sort) => {
            setSortBy(sort);
            setShowSortMenu(false);
          }}
          onToggleSortMenu={() => setShowSortMenu(!showSortMenu)}
          onCloseSortMenu={() => setShowSortMenu(false)}
          onSettings={() => setShowSettings('settings')}
          onShare={() => setShowSettings('share')}
          showBoardAdmin={boardPermissions.canManageBoards}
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
          toolbarExtra={boardActions.toolbarExtra}
          onRefresh={() => {
            void fetchBoard();
            void fetchActivities();
          }}
          refreshing={loading}
          onOpenInSearch={() => {
            const params = new URLSearchParams();
            if (workspaceId) params.set('workspaceIds', workspaceId);
            const q = boardActivityFilter.trim();
            if (q) params.set('q', q);
            if (filterAssigneeIds.length > 0) params.set('assigneeIds', csv(filterAssigneeIds));
            if (filterReporterIds.length > 0) params.set('reporterIds', csv(filterReporterIds));
            if (filterTypeKeys.length > 0) params.set('typeKeys', csv(filterTypeKeys));
            if (filterStatusKeys.length > 0) params.set('statusKeys', csv(filterStatusKeys));
            navigate(`/home/search?${params.toString()}`);
          }}
        />
      }
    >
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, overflowX: 'auto', overflowY: 'hidden', padding: '12px 16px' }}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={dndHandlers.onDragStart}
          onDragOver={dndHandlers.onDragOver}
          onDragEnd={dndHandlers.onDragEnd}
          onDragCancel={dndHandlers.onDragCancel}
        >
          <div style={{ display: 'flex', gap: '16px', height: '100%', minWidth: 'max-content' }}>
            {sortedColumns.map((column) => {
              const columnActivities = getActivitiesForColumn(column, displayActivities, workspaceStatuses);
              const exceeded = isColumnExceeded(column, displayActivities, workspaceStatuses);
              const bgColor = exceeded ? 'rgb(255 251 243)' : '#fff';

              return (
                <Column
                  key={column.id}
                  column={column}
                  activities={columnActivities}
                  background={bgColor}
                  validStatuses={validStatuses}
                  draggedActivity={draggedActivity}
                  onActivityClick={(activityId) => setExpandedActivityId(activityId)}
                  workspaceStatuses={workspaceStatuses}
                  selectedActivityId={expandedActivityId}
                  isCardSelected={boardSelection.isSelected}
                  onCardSelectionChange={boardSelection.toggle}
                  columnSelectState={boardSelection.getColumnSelectState(
                    columnActivities.map((a) => a.id),
                  )}
                  onColumnSelectAll={() =>
                    boardSelection.toggleColumn(columnActivities.map((a) => a.id))
                  }
                  showCardCheckboxes
                  rankDropIndicator={rankDropIndicator}
                  nowMs={nowMs}
                  canTransition={boardPermissions.canTransition}
                  canDragCard={canDragCard}
                />
              );
            })}
          </div>
          <DragOverlay>
            {draggedActivity ? (
              <div style={{ opacity: 0.5 }}>
                <ActivityCard activity={draggedActivity} nowMs={nowMs} />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {expandedActivityId && useOverlayPanel ? (
        <ActivityDetailOverlay
          activityId={expandedActivityId}
          onClose={closeDetail}
          onExpand={(id, path) => navigate(activityHref(workspaceId!, id, path))}
          onOpenRelatedActivity={(target) => setExpandedActivityId(target.id)}
        />
      ) : null}
      {expandedActivityId && !useOverlayPanel ? (
        <ActivityDetailModal
          activityId={expandedActivityId}
          onClose={closeDetail}
          onExpand={(id, path) => navigate(activityHref(workspaceId!, id, path))}
          onOpenRelatedActivity={(target) => setExpandedActivityId(target.id)}
        />
      ) : null}

      {showSettings === 'share' && (
        <ShareModal
          boardId={boardId!}
          boardName={board.name}
          users={catalogUsers}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showSettings === 'settings' && board && (
        <BoardSettingsModal
          board={board}
          workspaceStatuses={workspaceStatuses}
          onClose={() => setShowSettings(false)}
          onBoardUpdated={() => {
            fetchBoard();
            setShowSettings(false);
          }}
        />
      )}

      {showSettings && typeof showSettings === 'object' && showSettings.type === 'column' && board && (
        <ColumnConfigModal
          column={showSettings.column}
          workspaceStatuses={workspaceStatuses}
          boardId={boardId!}
          onClose={() => setShowSettings(false)}
          onColumnUpdated={() => {
            fetchBoard();
            setShowSettings(false);
          }}
        />
      )}

      {boardActions.modals}
    </BoardLayoutShell>
  );
}

function ShareModal({
  boardId,
  boardName,
  users,
  onClose,
}: {
  boardId: string;
  boardName: string;
  users: UserSelectorOption[];
  onClose: () => void;
}) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [sharing, setSharing] = useState(false);

  const handleShare = async () => {
    if (!selectedUserId) {
      showNotice({ variant: 'warning', message: 'Please select a user' });
      return;
    }

    setSharing(true);
    try {
      const token = getToken();
      const base = getRuntimeApiBase();
      const response = await fetch(`${base}/api/boards/${boardId}/share`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selectedUserId }),
      });

      if (response.ok) {
        showNotice({ variant: 'info', message: 'Board shared successfully!' });
        onClose();
      } else {
        const error = await response.json();
        showNotice({ variant: 'warning', message: error.error || 'Failed to share board' });
      }
    } catch (error) {
      console.error('Failed to share board:', error);
      showNotice({ variant: 'warning', message: 'Failed to share board' });
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}
      onClick={onClose}
    >
      <div
        style={{ background: 'var(--ng-surface-panel, #fff)', borderRadius: '8px', padding: '24px', maxWidth: '500px', width: '90%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0, fontSize: '20px', fontWeight: 600, color: '#111827' }}>Share Board</h2>
        <p style={{ color: '#667085', fontSize: '14px', marginBottom: '16px' }}>Share "{boardName}" with a user</p>
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500, color: '#344054' }}>Select User</label>
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            style={{ width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: '6px', fontSize: '14px' }}
          >
            <option value="">Choose a user...</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>{user.fullName || user.email}</option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '8px 16px', background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: '6px', cursor: 'pointer', fontSize: '14px', color: '#344054' }}>Cancel</button>
          <button
            onClick={handleShare}
            disabled={sharing || !selectedUserId}
            style={{ padding: '8px 16px', background: selectedUserId && !sharing ? '#3B82F6' : '#9CA3AF', border: 'none', borderRadius: '6px', cursor: selectedUserId && !sharing ? 'pointer' : 'not-allowed', fontSize: '14px', color: '#fff' }}
          >
            {sharing ? 'Sharing...' : 'Share'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Column({
  column,
  activities,
  background,
  validStatuses,
  draggedActivity,
  onActivityClick,
  workspaceStatuses,
  selectedActivityId,
  showCardCheckboxes,
  isCardSelected,
  onCardSelectionChange,
  columnSelectState = 'none',
  onColumnSelectAll,
  rankDropIndicator,
  nowMs,
  canTransition = true,
  canDragCard = true,
}: {
  column: BoardColumn;
  activities: Activity[];
  background: string;
  validStatuses: Record<string, ActivityStatus[]>;
  draggedActivity: Activity | null;
  onActivityClick: (activityId: string) => void;
  workspaceStatuses: ActivityStatus[];
  selectedActivityId: string | null;
  showCardCheckboxes?: boolean;
  isCardSelected?: (id: string) => boolean;
  onCardSelectionChange?: (id: string) => void;
  columnSelectState?: ColumnSelectState;
  onColumnSelectAll?: () => void;
  rankDropIndicator?: RankDropIndicator;
  nowMs?: number;
  canTransition?: boolean;
  canDragCard?: boolean;
}) {
  const canDrop = draggedActivity
    ? (validStatuses[draggedActivity.id] || []).some((status) => column.statusMapping.includes(status.id))
    : false;

  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { type: 'column', columnId: column.id },
    /** Invalid columns must not participate in hit-testing or the last column can “win” collisions. */
    disabled: Boolean(draggedActivity) && (!canDrop || !canTransition),
  });

  const columnStatuses = workspaceStatuses.filter((status) => column.statusMapping.includes(status.id));
  const isDragging = Boolean(draggedActivity);
  const isDragFromThisColumn = Boolean(
    draggedActivity && column.statusMapping.includes(draggedActivity.currentStatus.id),
  );
  /** Jira-like: hide cards + show status targets on accessible non-source columns (NG-757-P8). */
  const showDropTargets = isDragging && canDrop && !isDragFromThisColumn;
  const showInvalidEmpty = isDragging && !canDrop && !isDragFromThisColumn;
  const doneOnlyColumn =
    columnStatuses.length > 0 &&
    columnStatuses.every((s) => (s.category || '').trim().toUpperCase() === 'DONE');

  const validBorder = showDropTargets || (isOver && canDrop);
  const columnBg = showDropTargets
    ? KANBAN_DRAG_VALID_BG
    : showInvalidEmpty
      ? KANBAN_DRAG_INVALID_BG
      : background;

  const zonesToShow = showDropTargets
    ? columnStatuses.filter((status) =>
        (validStatuses[draggedActivity!.id] || []).some((s) => s.id === status.id),
      )
    : [];

  return (
    <div
      ref={setNodeRef}
      style={{
        width: '280px',
        minWidth: '280px',
        background: columnBg,
        borderRadius: '8px',
        display: 'flex',
        flexDirection: 'column',
        opacity: showInvalidEmpty ? 0.55 : 1,
        borderTop: (() => {
          const c = resolveBoardColumnColor(column);
          return c ? `4px solid ${c}` : '1px solid #EAECF0';
        })(),
        borderRight: validBorder ? `1px solid ${KANBAN_DRAG_VALID_BORDER}` : '1px solid #EAECF0',
        borderBottom: validBorder ? `1px solid ${KANBAN_DRAG_VALID_BORDER}` : '1px solid #EAECF0',
        borderLeft: validBorder ? `1px solid ${KANBAN_DRAG_VALID_BORDER}` : '1px solid #EAECF0',
        boxSizing: 'border-box',
        transition: 'background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease',
      }}
    >
      <BoardColumnHeader
        title={column.name}
        subtitle={
          showDropTargets
            ? `${zonesToShow.length} status target${zonesToShow.length === 1 ? '' : 's'}`
            : `${activities.length} ${activities.length === 1 ? 'item' : 'items'}${column.wipLimit ? ` / ${column.wipLimit} WIP` : ''}`
        }
        selectState={columnSelectState}
        eligibleCount={activities.length}
        onToggleSelectAll={() => onColumnSelectAll?.()}
        showSelectAll={Boolean(showCardCheckboxes) && !showDropTargets && !showInvalidEmpty}
      />

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '8px', position: 'relative' }}>
        {showDropTargets ? (
          zonesToShow.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#667085', fontSize: '13px' }}>
              No mapped status for this transition
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '6px' }}>
              {zonesToShow.map((status) => (
                <StatusZone
                  key={status.id}
                  zoneId={`${column.id}-${status.id}`}
                  columnId={column.id}
                  status={status}
                  activities={[]}
                  canDrop
                  dragging
                  hideCards
                  onActivityClick={onActivityClick}
                  selectedActivityId={selectedActivityId}
                  height={`${100 / Math.max(zonesToShow.length, 1)}%`}
                  doneStatusTint={(status.category || '').trim().toUpperCase() === 'DONE'}
                  showCardCheckboxes={showCardCheckboxes}
                  isCardSelected={isCardSelected}
                  onCardSelectionChange={onCardSelectionChange}
                  rankDropIndicator={rankDropIndicator}
                />
              ))}
            </div>
          )
        ) : showInvalidEmpty ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#98A2B3', fontSize: '13px' }}>
            Not available
          </div>
        ) : activities.length === 0 ? (
          <div
            style={{
              padding: '24px',
              textAlign: 'center',
              color: '#667085',
              fontSize: '14px',
            }}
          >
            No activities
          </div>
        ) : (
          <SortableContext items={activities.map((a) => a.id)} strategy={verticalListSortingStrategy}>
            {activities.map((activity) => (
              <div key={activity.id} style={{ marginBottom: '8px' }}>
                <ActivityCard
                  activity={activity}
                  onClick={() => onActivityClick(activity.id)}
                  isSelected={selectedActivityId === activity.id}
                  doneColumnTint={doneOnlyColumn}
                  showCheckbox={showCardCheckboxes}
                  checked={isCardSelected?.(activity.id)}
                  onCheckboxChange={() => onCardSelectionChange?.(activity.id)}
                  rankDropPosition={
                    rankDropIndicator?.activityId === activity.id ? rankDropIndicator.position : null
                  }
                  nowMs={nowMs}
                  canDrag={canDragCard}
                />
              </div>
            ))}
          </SortableContext>
        )}
      </div>
    </div>
  );
}

function StatusZone({
  zoneId,
  columnId,
  status,
  activities,
  canDrop,
  dragging,
  hideCards,
  onActivityClick,
  selectedActivityId,
  height,
  doneStatusTint,
  showCardCheckboxes,
  isCardSelected,
  onCardSelectionChange,
  rankDropIndicator,
}: {
  zoneId: string;
  columnId: string;
  status: ActivityStatus;
  activities: Activity[];
  canDrop: boolean;
  dragging: boolean;
  hideCards?: boolean;
  onActivityClick: (activityId: string) => void;
  selectedActivityId: string | null;
  height: string;
  doneStatusTint: boolean;
  showCardCheckboxes?: boolean;
  isCardSelected?: (id: string) => boolean;
  onCardSelectionChange?: (id: string) => void;
  rankDropIndicator?: RankDropIndicator;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: zoneId,
    data: { type: 'zone', columnId, statusId: status.id },
    disabled: dragging && !canDrop,
  });
  const active = isOver && canDrop;
  return (
    <div
      ref={setNodeRef}
      style={{
        flex: `0 0 ${height}`,
        minHeight: hideCards ? '72px' : '100px',
        background: active ? KANBAN_DRAG_ZONE_OVER_BG : hideCards ? KANBAN_DRAG_ZONE_BG : '#F9FAFB',
        border: active ? KANBAN_DRAG_ZONE_OVER_BORDER : hideCards ? KANBAN_DRAG_ZONE_BORDER : '1px dashed #D1D5DB',
        borderRadius: '6px',
        padding: '8px',
        overflowY: 'auto',
        transition: 'all 0.15s',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: hideCards ? 'center' : 'flex-start',
      }}
    >
      <div
        style={{
          fontSize: hideCards ? '13px' : '12px',
          fontWeight: hideCards ? 600 : 500,
          color: active ? '#1D4ED8' : '#344054',
          marginBottom: hideCards ? 0 : '8px',
          paddingBottom: hideCards ? 0 : '4px',
          borderBottom: hideCards ? 'none' : '1px solid #EAECF0',
          textAlign: hideCards ? 'center' : 'left',
        }}
      >
        {status.name}
      </div>
      {!hideCards ? (
        <SortableContext items={activities.map((a) => a.id)} strategy={verticalListSortingStrategy}>
          {activities.map((activity) => (
            <div key={activity.id} style={{ marginBottom: '8px' }}>
              <ActivityCard
                activity={activity}
                onClick={() => onActivityClick(activity.id)}
                isSelected={selectedActivityId === activity.id}
                doneColumnTint={doneStatusTint}
                showCheckbox={showCardCheckboxes}
                checked={isCardSelected?.(activity.id)}
                onCheckboxChange={() => onCardSelectionChange?.(activity.id)}
                rankDropPosition={
                  rankDropIndicator?.activityId === activity.id ? rankDropIndicator.position : null
                }
              />
            </div>
          ))}
        </SortableContext>
      ) : null}
      {hideCards || activities.length === 0 ? (
        <div style={{ padding: hideCards ? '4px 0 0' : '16px', textAlign: 'center', color: active ? '#2563EB' : '#9CA3AF', fontSize: '12px' }}>
          Drop here
        </div>
      ) : null}
    </div>
  );
}
