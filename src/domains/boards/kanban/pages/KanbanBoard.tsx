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
import ActivityDetailModal from '../../../activities/components/ActivityDetailModal';
import ActivityDetailPanel from '../../../activities/components/ActivityDetailPanel';
import ColumnConfigModal from '../components/ColumnConfigModal';
import BoardSettingsModal from '../components/BoardSettingsModal';
import KanbanToolbar from '../components/KanbanToolbar';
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
  type RankDropIndicator,
} from '../lib/kanban-dnd';
import { intersectActivitiesByIds } from '../../shared/lib/intersectActivitiesByIds';
import { useDebouncedFtsIdSet } from '../../../search/hooks/useDebouncedFtsIdSet';
import { useActivityUpdatedSync } from '../../../activities/hooks/useActivityUpdatedSync';
import { useBoardActivityToolbarActions } from '../../hooks/useBoardActivityToolbarActions';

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
  priority?: number | null;
  updatedAt: string;
  createdAt: string;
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

const SPLIT_PANEL_MIN_WIDTH_PX = 960;

export default function KanbanBoard() {
  const { workspaceId, boardId } = useParams<{ workspaceId: string; boardId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [meId, setMeId] = useState<string | null>(() => getCurrentUser()?.id ?? null);
  const [loading, setLoading] = useState(true);
  const [board, setBoard] = useState<Board | null>(null);
  const [workspaceSlug, setWorkspaceSlug] = useState('');
  const [activities, setActivities] = useState<Activity[]>([]);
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
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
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

  const fetchBoard = async () => {
    try {
      const token = getToken();
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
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
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
      const response = await fetch(`${base}/api/workspaces/${workspaceId}/activities?listMode=flat&limit=1000`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        let sortedActivities = data.items ?? data.activities ?? [];

        switch (sortBy) {
          case 'rank':
            sortedActivities.sort((a: Activity, b: Activity) => {
              if (!a.rank && !b.rank) return 0;
              if (!a.rank) return 1;
              if (!b.rank) return -1;
              return a.rank.localeCompare(b.rank);
            });
            break;
          case 'priority':
            sortedActivities.sort((a: Activity, b: Activity) => (a.priority ?? 999) - (b.priority ?? 999));
            break;
          case 'updated':
            sortedActivities.sort((a: Activity, b: Activity) =>
              new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
            );
            break;
          case 'created':
            sortedActivities.sort((a: Activity, b: Activity) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
            break;
          case 'assignee':
            sortedActivities.sort((a: Activity, b: Activity) =>
              (a.assignee?.email || '').localeCompare(b.assignee?.email || '')
            );
            break;
        }

        setActivities(sortedActivities);
      }
    } catch (error) {
      console.error('Failed to fetch activities:', error);
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  };

  const refreshFromDetailPanel = useCallback(() => {
    void fetchActivities({ silent: true });
  }, [workspaceId, sortBy]);

  useActivityUpdatedSync(refreshFromDetailPanel);

  useEffect(() => {
    fetchActivities();
  }, [sortBy]);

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
  });
  const boardSelection = boardActions.boardSelection;

  if (loading && !board) {
    return (
      <div style={{ padding: '24px', textAlign: 'center' }}>
        <p>Loading board...</p>
      </div>
    );
  }

  if (!board) {
    return (
      <div style={{ padding: '24px' }}>
        <p>Board not found</p>
      </div>
    );
  }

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
          onBack={() => navigate(`/workspaces/${workspaceId}`)}
          onSortChange={(sort) => {
            setSortBy(sort);
            setShowSortMenu(false);
          }}
          onToggleSortMenu={() => setShowSortMenu(!showSortMenu)}
          onCloseSortMenu={() => setShowSortMenu(false)}
          onSettings={() => setShowSettings('settings')}
          onShare={() => setShowSettings('share')}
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
      <div
        style={{
          flex: 1,
          minWidth: 0,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'stretch',
          overflow: 'hidden',
          padding: 0,
          gap: 0,
        }}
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
                    showCardCheckboxes
                    rankDropIndicator={rankDropIndicator}
                  />
                );
              })}
            </div>
            <DragOverlay>
              {draggedActivity ? (
                <div style={{ opacity: 0.5 }}>
                  <ActivityCard activity={draggedActivity} />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>

        {useSplitDetailPanel && expandedActivityId && (
          <div
            style={{
              width: '50%',
              flexShrink: 0,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <ActivityDetailPanel
              activityId={expandedActivityId}
              onClose={() => setExpandedActivityId(null)}
              onExpand={(key) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
            />
          </div>
        )}
      </div>

      {expandedActivityId && !useSplitDetailPanel && (
        <ActivityDetailModal
          activityId={expandedActivityId}
          onClose={() => setExpandedActivityId(null)}
          onExpand={(key) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
        />
      )}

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
      alert('Please select a user');
      return;
    }

    setSharing(true);
    try {
      const token = getToken();
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
      const response = await fetch(`${base}/api/boards/${boardId}/share`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selectedUserId }),
      });

      if (response.ok) {
        alert('Board shared successfully!');
        onClose();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to share board');
      }
    } catch (error) {
      console.error('Failed to share board:', error);
      alert('Failed to share board');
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
        style={{ background: '#fff', borderRadius: '8px', padding: '24px', maxWidth: '500px', width: '90%' }}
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
          <button onClick={onClose} style={{ padding: '8px 16px', background: '#fff', border: '1px solid #EAECF0', borderRadius: '6px', cursor: 'pointer', fontSize: '14px', color: '#344054' }}>Cancel</button>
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
  rankDropIndicator,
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
  rankDropIndicator?: RankDropIndicator;
}) {
  const canDrop = draggedActivity
    ? (validStatuses[draggedActivity.id] || []).some((status) => column.statusMapping.includes(status.id))
    : false;

  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { type: 'column', columnId: column.id },
    /** Invalid columns must not participate in hit-testing or the last column can “win” collisions. */
    disabled: Boolean(draggedActivity) && !canDrop,
  });

  const columnStatuses = workspaceStatuses.filter((status) => column.statusMapping.includes(status.id));
  const hasMultipleStatuses = column.statusMapping.length > 1;
  const isDragFromThisColumn = draggedActivity && column.statusMapping.includes(draggedActivity.currentStatus.id);
  const shouldShowZones = hasMultipleStatuses && draggedActivity && !isDragFromThisColumn;
  const doneOnlyColumn =
    columnStatuses.length > 0 &&
    columnStatuses.every((s) => (s.category || '').trim().toUpperCase() === 'DONE');

  return (
    <div
      ref={setNodeRef}
      style={{
        width: '280px',
        minWidth: '280px',
        background,
        borderRadius: '8px',
        display: 'flex',
        flexDirection: 'column',
        opacity: isOver && canDrop ? 0.8 : 1,
        borderTop: (() => {
          const c = resolveBoardColumnColor(column);
          return c ? `4px solid ${c}` : '1px solid #EAECF0';
        })(),
        borderRight: isOver && canDrop ? '1px solid #3B82F6' : '1px solid #EAECF0',
        borderBottom: isOver && canDrop ? '1px solid #3B82F6' : '1px solid #EAECF0',
        borderLeft: isOver && canDrop ? '1px solid #3B82F6' : '1px solid #EAECF0',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #EAECF0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: '#111827' }}>{column.name}</h3>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#667085' }}>
            {activities.length} {activities.length === 1 ? 'item' : 'items'}
            {column.wipLimit && ` / ${column.wipLimit} WIP`}
          </p>
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '8px', position: 'relative' }}>
        {shouldShowZones ? (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '2px' }}>
            {columnStatuses.slice(0, 3).map((status) => {
              const zoneId = `${column.id}-${status.id}`;
              const zoneActivities = activities.filter((a) => a.currentStatus.key === status.key);
              const canDropInZone = draggedActivity
                ? (validStatuses[draggedActivity.id] || []).some((s) => s.id === status.id)
                : false;
              return (
                <StatusZone
                  key={status.id}
                  zoneId={zoneId}
                  columnId={column.id}
                  status={status}
                  activities={zoneActivities}
                  canDrop={canDropInZone}
                  dragging={Boolean(draggedActivity)}
                  onActivityClick={onActivityClick}
                  selectedActivityId={selectedActivityId}
                  height={`${100 / Math.min(columnStatuses.length, 3)}%`}
                  doneStatusTint={(status.category || '').trim().toUpperCase() === 'DONE'}
                  showCardCheckboxes={showCardCheckboxes}
                  isCardSelected={isCardSelected}
                  onCardSelectionChange={onCardSelectionChange}
                  rankDropIndicator={rankDropIndicator}
                />
              );
            })}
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
  return (
    <div
      ref={setNodeRef}
      style={{
        flex: `0 0 ${height}`,
        minHeight: '100px',
        background: isOver && canDrop ? '#EFF6FF' : '#F9FAFB',
        border: isOver && canDrop ? '2px solid #3B82F6' : '1px dashed #D1D5DB',
        borderRadius: '4px',
        padding: '8px',
        overflowY: 'auto',
        transition: 'all 0.2s',
      }}
    >
      <div style={{ fontSize: '12px', fontWeight: 500, color: '#667085', marginBottom: '8px', paddingBottom: '4px', borderBottom: '1px solid #EAECF0' }}>
        {status.name}
      </div>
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
      {activities.length === 0 && (
        <div style={{ padding: '16px', textAlign: 'center', color: '#9CA3AF', fontSize: '12px' }}>
          Drop here
        </div>
      )}
    </div>
  );
}
