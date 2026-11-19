import { DragStartEvent, DragEndEvent, DragOverEvent } from '@dnd-kit/core';
import { getToken } from '../../../../shared/lib/auth';
import { showToast } from '../../../../shared/components/toast';
import { showNotice } from '../../../../shared/components/notice';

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

export type SortOption = 'rank' | 'priority' | 'updated' | 'created' | 'assignee';

export type RankDropIndicator = {
  activityId: string;
  position: 'before' | 'after';
} | null;

export const SORT_LABELS: Record<SortOption, string> = {
  rank: 'Rank',
  priority: 'Priority',
  updated: 'Updated',
  created: 'Created',
  assignee: 'Assignee',
};

export function sortActivities(activities: Activity[], sortBy: SortOption): Activity[] {
  const sorted = [...activities];
  switch (sortBy) {
    case 'rank':
      sorted.sort((a, b) => {
        if (!a.rank && !b.rank) return 0;
        if (!a.rank) return 1;
        if (!b.rank) return -1;
        return a.rank.localeCompare(b.rank);
      });
      break;
    case 'priority': {
      // High → low by PriorityOption.weight (Critical first); missing priority last (NGB-094 / NG-744).
      const weightOf = (a: Activity) => a.priorityOption?.weight ?? a.priority ?? Number.NEGATIVE_INFINITY;
      sorted.sort((a, b) => weightOf(b) - weightOf(a));
      break;
    }
    case 'updated':
      sorted.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      break;
    case 'created':
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
    case 'assignee':
      sorted.sort((a, b) => (a.assignee?.email || '').localeCompare(b.assignee?.email || ''));
      break;
  }
  return sorted;
}

export function getActivitiesForColumn(
  column: BoardColumn,
  activities: Activity[],
  workspaceStatuses: ActivityStatus[],
): Activity[] {
  const statusKeysInColumn = new Set(
    workspaceStatuses
      .filter((s) => column.statusMapping.includes(s.id))
      .map((s) => s.key)
  );
  return activities.filter((activity) => statusKeysInColumn.has(activity.currentStatus.key));
}

export function getColumnActivityCount(
  column: BoardColumn,
  activities: Activity[],
  workspaceStatuses: ActivityStatus[],
): number {
  return getActivitiesForColumn(column, activities, workspaceStatuses).length;
}

export function isColumnExceeded(
  column: BoardColumn,
  activities: Activity[],
  workspaceStatuses: ActivityStatus[],
): boolean {
  const count = getColumnActivityCount(column, activities, workspaceStatuses);
  if (column.wipLimit && count > column.wipLimit) return true;
  if (column.maxLimit && count > column.maxLimit) return true;
  return false;
}

export function isLastColumn(column: BoardColumn, board: Board): boolean {
  const sortedColumns = [...board.columns].sort((a, b) => a.orderIndex - b.orderIndex);
  return sortedColumns[sortedColumns.length - 1]?.id === column.id;
}

export interface DndHandlers {
  onDragStart: (event: DragStartEvent) => void;
  onDragOver: (event: DragOverEvent) => void;
  onDragEnd: (event: DragEndEvent) => void;
  onDragCancel: () => void;
}

export function createDndHandlers(deps: {
  activities: Activity[];
  board: Board | null;
  workspaceStatuses: ActivityStatus[];
  validStatuses: Record<string, ActivityStatus[]>;
  sortBy: SortOption;
  setDraggedActivity: (a: Activity | null) => void;
  setActivities: React.Dispatch<React.SetStateAction<Activity[]>>;
  setRankDropIndicator?: (indicator: RankDropIndicator) => void;
  getValidTransitions: (activityId: string) => Promise<ActivityStatus[]>;
  fetchActivities: (opts?: { silent?: boolean }) => void | Promise<void>;
}): DndHandlers {
  const {
    activities, board, workspaceStatuses, validStatuses, sortBy,
    setDraggedActivity, setActivities, setRankDropIndicator, getValidTransitions, fetchActivities,
  } = deps;

  const clearRankIndicator = () => setRankDropIndicator?.(null);

  const onDragStart = async (event: DragStartEvent) => {
    clearRankIndicator();
    const { active } = event;
    const activity = activities.find((a) => a.id === active.id);
    if (activity) {
      setDraggedActivity(activity);
      await getValidTransitions(activity.id);
    }
  };

  const onDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || !board || sortBy !== 'rank') {
      clearRankIndicator();
      return;
    }

    const activity = activities.find((a) => a.id === active.id);
    if (!activity) {
      clearRankIndicator();
      return;
    }

    const sourceColumn = board.columns.find((c) => c.statusMapping.includes(activity.currentStatus.id));
    if (!sourceColumn) {
      clearRankIndicator();
      return;
    }

    const overId = String(over.id);
    const overActivity = activities.find((a) => a.id === overId);
    if (!overActivity || overId === activity.id) {
      clearRankIndicator();
      return;
    }

    const targetColumn = board.columns.find((c) => c.statusMapping.includes(overActivity.currentStatus.id));
    if (!targetColumn || targetColumn.id !== sourceColumn.id) {
      clearRankIndicator();
      return;
    }

    const activeRect = active.rect.current.translated ?? active.rect.current.initial;
    const overRect = over.rect;
    if (!activeRect || !overRect) {
      setRankDropIndicator?.({ activityId: overId, position: 'after' });
      return;
    }

    const activeCenterY = activeRect.top + activeRect.height / 2;
    const overMiddleY = overRect.top + overRect.height / 2;
    const position = activeCenterY < overMiddleY ? 'before' : 'after';
    setRankDropIndicator?.({ activityId: overId, position });
  };

  const onDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    clearRankIndicator();
    setDraggedActivity(null);

    if (!over || !board) return;
    if (over.id === active.id) return;

    const activity = activities.find((a) => a.id === active.id);
    if (!activity) return;

    const sourceColumn = board.columns.find((c) => c.statusMapping.includes(activity.currentStatus.id));

    let targetColumnId: string;
    let targetStatusId: string | null = null;

    const overData: any = (over as any).data?.current || null;
    if (overData && overData.type === 'zone') {
      targetColumnId = overData.columnId;
      targetStatusId = overData.statusId;
    } else if (overData && overData.type === 'column') {
      targetColumnId = overData.columnId;
    } else if (typeof over.id === 'string' && over.id.includes('-')) {
      const [colId, statusId] = over.id.split('-');
      targetColumnId = colId;
      targetStatusId = statusId;
    } else {
      targetColumnId = over.id as string;
      if (!board.columns.some((c) => c.id === targetColumnId)) {
        const overActivity = activities.find((a) => a.id === String(over.id));
        if (overActivity) {
          const statusKey = overActivity.currentStatus?.key;
          const status = workspaceStatuses.find((s) => s.key === statusKey);
          const inferred = status
            ? board.columns.find((c) => c.statusMapping.includes(status.id))
            : undefined;
          if (inferred) {
            targetColumnId = inferred.id;
          }
        }
      }
    }

    const targetColumn = board.columns.find((col) => col.id === targetColumnId);
    if (!targetColumn) return;

    if (
      sourceColumn &&
      sourceColumn.id === targetColumn.id &&
      (!targetStatusId || targetStatusId === activity.currentStatus.id)
    ) {
      const columnActivities = getActivitiesForColumn(targetColumn, activities, workspaceStatuses);
      const droppedOnCard =
        typeof over.id === 'string' &&
        over.id !== activity.id &&
        columnActivities.some((a) => a.id === over.id);

      if (sortBy !== 'rank') {
        if (droppedOnCard) {
          showToast({
            variant: 'yellow',
            message: 'Manual ranking is only available when sorted by Rank.',
          });
        }
        return;
      }

      const oldIndex = columnActivities.findIndex((a) => a.id === activity.id);
      let newIndex = oldIndex;
      if (droppedOnCard) {
        newIndex = columnActivities.findIndex((a) => a.id === over.id);
        if (oldIndex < newIndex) newIndex++;
      }
      if (newIndex !== oldIndex && newIndex >= 0) {
        const updated = [...columnActivities];
        const [moved] = updated.splice(oldIndex, 1);
        updated.splice(newIndex, 0, moved);

        setActivities((prev) => {
          const updatedIds = new Set(updated.map((a) => a.id));
          const reordered: Record<string, Activity> = {};
          updated.forEach((a, i) => {
            reordered[a.id] = updated[i];
          });
          return prev.map((a) => (updatedIds.has(a.id) ? reordered[a.id] : a));
        });

        const token = getToken();
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
        try {
          const response = await fetch(`${base}/api/activities/reorder-bulk`, {
            method: 'PATCH',
            credentials: 'include',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              activityIds: updated.map((a) => a.id),
              workspaceId: board.workspaceId,
            }),
          });
          if (!response.ok) {
            let message = 'Failed to reorder cards';
            try {
              const body = (await response.json()) as { error?: string };
              if (body?.error) message = body.error;
            } catch {
              /* ignore */
            }
            showToast({ variant: 'red', message });
          }
        } catch (error) {
          console.error('[KANBAN][DRAG] rank reorder error', error);
          showToast({ variant: 'red', message: 'Failed to reorder cards' });
        } finally {
          setTimeout(() => fetchActivities({ silent: true }), 100);
        }
      }
      return;
    }

    const targetStatusIds = targetColumn.statusMapping;
    if (!targetStatusId && targetStatusIds.includes(activity.currentStatus.id)) return;

    let targetStatus: ActivityStatus | undefined;
    const validStatusesForActivity = validStatuses[activity.id] || [];

    if (targetStatusId) {
      targetStatus = validStatusesForActivity.find((s) => s.id === targetStatusId);
    } else {
      targetStatus = validStatusesForActivity.find((status) =>
        targetStatusIds.includes(status.id)
      );
    }

    if (!targetStatus) return;

    try {
      const canonicalStatus =
        workspaceStatuses.find((s) => s.id === targetStatus!.id) || (targetStatus as any);
      const { withDoneTimeGate } = await import('../../../activities/lib/done-time-confirm-bus');
      const committed = await withDoneTimeGate({
        activityId: activity.id,
        activityKey: activity.key,
        activityName: activity.summary,
        category: (canonicalStatus as any)?.category || targetStatus.category,
        apply: async () => {
          const token = getToken();
          const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
          const response = await fetch(`${base}/api/activities/${activity.id}/move-to-status`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ statusId: targetStatus.id }),
          });
          if (!response.ok) {
            let error: any = null;
            try {
              error = await response.json();
            } catch {}
            showNotice({
              variant: 'warning',
              message: (error && error.error) || 'Failed to move activity',
            });
            throw new Error('move failed');
          }
          setActivities((prev) =>
            prev.map((a) =>
              a.id === activity.id ? { ...a, currentStatus: canonicalStatus as any } : a,
            ),
          );
          setTimeout(() => fetchActivities({ silent: true }), 100);
        },
      });
      if (!committed) {
        // Cancelled DONE gate — refresh to restore column position
        setTimeout(() => fetchActivities({ silent: true }), 50);
      }
    } catch (error) {
      console.error('[KANBAN][DRAG] network error', error);
      showNotice({ variant: 'warning', message: 'Failed to move activity' });
    }
  };

  const onDragCancel = () => {
    clearRankIndicator();
    setDraggedActivity(null);
  };

  return { onDragStart, onDragOver, onDragEnd, onDragCancel };
}
