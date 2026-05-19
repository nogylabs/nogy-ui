import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import BoardLayoutShell from '../../shared/layouts/BoardLayoutShell';
import KanbanToolbar from '../../kanban/components/KanbanToolbar';
import BoardSettingsModal from '../../kanban/components/BoardSettingsModal';
import ActivityDetailPanel from '../../../activities/components/ActivityDetailPanel';
import ActivityDetailModal from '../../../activities/components/ActivityDetailModal';
import { getToken, getCurrentUser, IDENTITY_USER_UPDATED_EVENT } from '../../../../shared/lib/auth';
import { resolveViewerTokensInIdList } from '../../../../shared/lib/viewer-user-filter';
import type { UserSelectorOption } from '../../../../shared/components/UserSelector';
import type { ActivityTypeTagOption } from '../../../../shared/components/ActivityTypeTagSelector';
import type { StatusTagOption } from '../../../../shared/components/StatusTagSelector';
import { createDndHandlers, SortOption } from '../../kanban/lib/kanban-dnd';
import type { ScrumViewMode, ScrumSprint, ScrumTask, ScrumTeamMember } from '../lib/scrum-types';
import { INITIAL_SPRINTS, INITIAL_TASKS_WITH_ASSIGNEES, INITIAL_TEAM } from '../lib/scrum-mock-data';
import ScrumBacklogView from '../components/ScrumBacklogView';
import ScrumMetricsView from '../components/ScrumMetricsView';
import ScrumActiveSprintView from '../components/ScrumActiveSprintView';
import SprintReviewModal from '../components/modals/SprintReviewModal';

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
  priority?: number | null;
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
  const [board, setBoard] = useState<Board>(initialBoard);
  const [sprints, setSprints] = useState<ScrumSprint[]>(() => INITIAL_SPRINTS.map((s) => ({ ...s })));
  const [tasks, setTasks] = useState<ScrumTask[]>(() => INITIAL_TASKS_WITH_ASSIGNEES.map((t) => ({ ...t })));
  const [team] = useState<ScrumTeamMember[]>(INITIAL_TEAM);
  const [reviewSprint, setReviewSprint] = useState<ScrumSprint | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [workspaceStatuses, setWorkspaceStatuses] = useState<ActivityStatus[]>([]);
  const [validStatuses, setValidStatuses] = useState<Record<string, ActivityStatus[]>>({});
  const [sortBy, setSortBy] = useState<SortOption>('rank');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [draggedActivity, setDraggedActivity] = useState<Activity | null>(null);
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [meId, setMeId] = useState<string | null>(() => getCurrentUser()?.id ?? null);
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

  useEffect(() => {
    const onIdentity = () => setMeId(getCurrentUser()?.id ?? null);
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
        return n;
      }, { replace: true });
    },
    [setSearchParams]
  );

  useEffect(() => {
    setBoardActivityFilter(searchParams.get('q') ?? '');
    setFilterAssigneeIds(qsCsvList(searchParams.get('assigneeIds')));
    setFilterReporterIds(qsCsvList(searchParams.get('reporterIds')));
    setFilterTypeKeys(qsCsvList(searchParams.get('typeKeys')));
    setFilterStatusKeys(qsCsvList(searchParams.get('statusKeys')));
  }, [searchParams]);

  const fetchWorkspaceStatuses = async () => {
    try {
      const token = getToken();
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
      const response = await fetch(`${base}/api/workspaces/${workspaceId}/workflow-statuses`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setWorkspaceStatuses(Array.isArray(data) ? data : data.statuses || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSearchFilterOptions = async () => {
    setSearchOptionsLoading(true);
    try {
      const token = getToken();
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
      const res = await fetch(`${base}/api/search/options`, { headers: { Authorization: `Bearer ${token}` }, credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setCatalogUsers(data.users || []);
        setCatalogTypes(data.types || []);
        setCatalogStatuses(data.statuses || []);
      }
    } finally {
      setSearchOptionsLoading(false);
    }
  };

  const fetchActivities = async () => {
    setLoading(true);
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
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkspaceStatuses();
    fetchSearchFilterOptions();
    fetchActivities();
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

  const displayActivities = useMemo(() => {
    let list = activities;
    if (resolvedAssigneeFilter.length > 0) list = list.filter((a) => a.assignee && resolvedAssigneeFilter.includes(a.assignee.id));
    if (resolvedReporterFilter.length > 0) list = list.filter((a) => resolvedReporterFilter.includes(a.reporter.id));
    if (filterTypeKeys.length > 0) list = list.filter((a) => filterTypeKeys.includes(a.activityType.key));
    if (filterStatusKeys.length > 0) list = list.filter((a) => filterStatusKeys.includes(a.currentStatus.key));
    const t = boardActivityFilter.trim().toLowerCase();
    if (!t) return list;
    return list.filter(
      (a) =>
        a.summary.toLowerCase().includes(t) ||
        a.key.toLowerCase().includes(t) ||
        (a.assignee?.fullName || '').toLowerCase().includes(t)
    );
  }, [activities, resolvedAssigneeFilter, resolvedReporterFilter, filterTypeKeys, filterStatusKeys, boardActivityFilter]);

  const activeSprint = sprints.find((s) => s.status === 'active');
  const sprintActivityKeys = new Set(
    tasks.filter((t) => t.sprintId === activeSprint?.id).map((t) => t.id)
  );
  const sprintActivities = useMemo(() => {
    const matched = displayActivities.filter((a) => sprintActivityKeys.has(a.key));
    return matched.length > 0 ? matched : displayActivities;
  }, [displayActivities, sprintActivityKeys]);

  const toolbar = (
    <KanbanToolbar
      boardName={board.name}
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
      onShare={() => {}}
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
      scrumViewMode={viewMode}
      onScrumViewModeChange={setViewMode}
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
  if (loading && viewMode === 'activeSprint') {
    body = <p style={{ padding: 24 }}>Loading activities…</p>;
  } else if (viewMode === 'backlog') {
    body = (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <ScrumBacklogView
          sprints={sprints}
          tasks={tasks}
          team={team}
          onUpdateSprints={setSprints}
          onUpdateTasks={setTasks}
          onCloseWithReview={(s) => setReviewSprint(s)}
        />
      </div>
    );
  } else if (viewMode === 'metrics') {
    body = (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <ScrumMetricsView sprints={sprints} tasks={tasks} team={team} />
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
        />
        {useSplitDetailPanel && expandedActivityId && (
          <div style={{ width: '50%', flexShrink: 0, minHeight: 0 }}>
            <ActivityDetailPanel
              activityId={expandedActivityId}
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
      {expandedActivityId && !useSplitDetailPanel && viewMode === 'activeSprint' && (
        <ActivityDetailModal
          activityId={expandedActivityId}
          onClose={() => setExpandedActivityId(null)}
          onExpand={(key) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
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
          tasks={tasks}
          team={team}
          onClose={() => setReviewSprint(null)}
          onComplete={(rollover) => {
            const sid = reviewSprint.id;
            setTasks((prev) =>
              prev.map((t) => {
                if (t.sprintId !== sid || t.done || t.status === 'done') return t.sprintId === sid ? { ...t, sprintId: undefined } : t;
                if (rollover === 'backlog') return { ...t, sprintId: undefined };
                const planning = sprints.find((s) => s.status === 'planning');
                return planning ? { ...t, sprintId: planning.id } : { ...t, sprintId: undefined };
              })
            );
            setSprints((prev) => prev.map((s) => (s.id === sid ? { ...s, status: 'completed' as const } : s)));
            setReviewSprint(null);
          }}
        />
      )}
    </>
  );
}
