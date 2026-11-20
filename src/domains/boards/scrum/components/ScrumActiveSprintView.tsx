import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { resolveBoardColumnColor } from '../../shared/board-column-colors';
import { useMemo } from 'react';
import ActivityCard from '../../kanban/components/ActivityCard';
import BoardColumnHeader from '../../kanban/components/BoardColumnHeader';
import { useSharedBoardClock } from '../../../activities/components/time/useSharedBoardClock';
import type { ColumnSelectState } from '../../hooks/useBoardActivitySelection';
import {
  getActivitiesForColumn,
  isColumnExceeded,
  type RankDropIndicator,
} from '../../kanban/lib/kanban-dnd';
import {
  KANBAN_DRAG_INVALID_BG,
  KANBAN_DRAG_VALID_BG,
  KANBAN_DRAG_VALID_BORDER,
  KANBAN_DRAG_ZONE_BG,
  KANBAN_DRAG_ZONE_BORDER,
  KANBAN_DRAG_ZONE_OVER_BG,
  KANBAN_DRAG_ZONE_OVER_BORDER,
} from '../../../../shared/components/kanban';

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
  activityType: { key: string; name: string };
  currentStatus: { id: string; key: string; name: string; category: string };
  assignee?: { id: string; email: string; fullName?: string } | null;
  reporter: { id: string; email: string; fullName?: string };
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
  color?: string | null;
};

type Props = {
  columns: BoardColumn[];
  activities: Activity[];
  workspaceStatuses: ActivityStatus[];
  validStatuses: Record<string, ActivityStatus[]>;
  draggedActivity: Activity | null;
  selectedActivityId: string | null;
  onActivityClick: (id: string) => void;
  dndHandlers: {
    onDragStart: (e: any) => void;
    onDragOver: (e: any) => void;
    onDragEnd: (e: any) => void;
    onDragCancel: () => void;
  };
  rankDropIndicator?: RankDropIndicator;
  showCardCheckboxes?: boolean;
  isCardSelected?: (id: string) => boolean;
  onCardSelectionChange?: (id: string) => void;
  getColumnSelectState?: (columnIds: string[]) => ColumnSelectState;
  onColumnSelectAll?: (columnIds: string[]) => void;
};

export default function ScrumActiveSprintView({
  columns,
  activities,
  workspaceStatuses,
  validStatuses,
  draggedActivity,
  selectedActivityId,
  onActivityClick,
  dndHandlers,
  rankDropIndicator,
  showCardCheckboxes,
  isCardSelected,
  onCardSelectionChange,
  getColumnSelectState,
  onColumnSelectAll,
}: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const sortedColumns = [...columns].sort((a, b) => a.orderIndex - b.orderIndex);
  const hasLiveSession = useMemo(
    () => activities.some((a) => Boolean(a.activeSessionStartedAt)),
    [activities],
  );
  const nowMs = useSharedBoardClock(hasLiveSession);

  if (sortedColumns.length === 0) {
    return (
      <div style={{ padding: 24, color: '#667085' }}>
        No columns configured for this board. Add columns in board settings (same as Kanban).
      </div>
    );
  }

  return (
    <div style={{ flex: 1, minWidth: 0, minHeight: 0, overflowX: 'auto', overflowY: 'hidden', padding: '12px 16px' }}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} {...dndHandlers}>
        <div style={{ display: 'flex', gap: 16, height: '100%', minWidth: 'max-content' }}>
          {sortedColumns.map((column) => {
            const columnActivities = getActivitiesForColumn(column, activities, workspaceStatuses);
            const exceeded = isColumnExceeded(column, activities, workspaceStatuses);
            return (
              <KanbanColumn
                key={column.id}
                column={column}
                activities={columnActivities}
                background={exceeded ? 'rgb(255 251 243)' : '#fff'}
                validStatuses={validStatuses}
                draggedActivity={draggedActivity}
                onActivityClick={onActivityClick}
                workspaceStatuses={workspaceStatuses}
                selectedActivityId={selectedActivityId}
                showCardCheckboxes={showCardCheckboxes}
                isCardSelected={isCardSelected}
                onCardSelectionChange={onCardSelectionChange}
                columnSelectState={
                  getColumnSelectState?.(columnActivities.map((a) => a.id)) ?? 'none'
                }
                onColumnSelectAll={() =>
                  onColumnSelectAll?.(columnActivities.map((a) => a.id))
                }
                rankDropIndicator={rankDropIndicator}
                nowMs={nowMs}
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
  );
}

function KanbanColumn({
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
}: {
  column: BoardColumn;
  activities: Activity[];
  background: string;
  validStatuses: Record<string, ActivityStatus[]>;
  draggedActivity: Activity | null;
  onActivityClick: (id: string) => void;
  workspaceStatuses: ActivityStatus[];
  selectedActivityId: string | null;
  showCardCheckboxes?: boolean;
  isCardSelected?: (id: string) => boolean;
  onCardSelectionChange?: (id: string) => void;
  columnSelectState?: ColumnSelectState;
  onColumnSelectAll?: () => void;
  rankDropIndicator?: RankDropIndicator;
  nowMs?: number;
}) {
  const canDrop = draggedActivity
    ? (validStatuses[draggedActivity.id] || []).some((s) => column.statusMapping.includes(s.id))
    : false;
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { type: 'column', columnId: column.id },
    disabled: Boolean(draggedActivity) && !canDrop,
  });
  const columnStatuses = workspaceStatuses.filter((s) => column.statusMapping.includes(s.id));
  const isDragging = Boolean(draggedActivity);
  const isDragFromThisColumn = Boolean(
    draggedActivity && column.statusMapping.includes(draggedActivity.currentStatus.id),
  );
  const showDropTargets = isDragging && canDrop && !isDragFromThisColumn;
  const showInvalidEmpty = isDragging && !canDrop && !isDragFromThisColumn;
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
  const doneOnly =
    columnStatuses.length > 0 &&
    columnStatuses.every((s) => (s.category || '').toUpperCase() === 'DONE');

  return (
    <div
      ref={setNodeRef}
      style={{
        width: 280,
        minWidth: 280,
        background: columnBg,
        borderRadius: 8,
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
            : `${activities.length} items`
        }
        selectState={columnSelectState}
        eligibleCount={activities.length}
        onToggleSelectAll={() => onColumnSelectAll?.()}
        showSelectAll={Boolean(showCardCheckboxes) && !showDropTargets && !showInvalidEmpty}
      />
      <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
        {showDropTargets ? (
          zonesToShow.length === 0 ? (
            <p style={{ fontSize: 13, color: '#667085', textAlign: 'center', padding: 16 }}>
              No mapped status for this transition
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 6 }}>
              {zonesToShow.map((status) => (
                <ScrumStatusZone
                  key={status.id}
                  zoneId={`${column.id}-${status.id}`}
                  columnId={column.id}
                  status={status}
                />
              ))}
            </div>
          )
        ) : showInvalidEmpty ? (
          <p style={{ fontSize: 13, color: '#98A2B3', textAlign: 'center', padding: 16 }}>Not available</p>
        ) : (
          <SortableContext items={activities.map((a) => a.id)} strategy={verticalListSortingStrategy}>
            {activities.length === 0 ? (
              <p style={{ fontSize: 13, color: '#9CA3AF', textAlign: 'center', padding: 16 }}>No activities</p>
            ) : (
              activities.map((activity) => (
                <div key={activity.id} style={{ marginBottom: 8 }}>
                  <ActivityCard
                    activity={activity}
                    onClick={() => onActivityClick(activity.id)}
                    isSelected={selectedActivityId === activity.id}
                    doneColumnTint={doneOnly}
                    showCheckbox={showCardCheckboxes}
                    checked={isCardSelected?.(activity.id)}
                    onCheckboxChange={() => onCardSelectionChange?.(activity.id)}
                    rankDropPosition={
                      rankDropIndicator?.activityId === activity.id ? rankDropIndicator.position : null
                    }
                    nowMs={nowMs}
                  />
                </div>
              ))
            )}
          </SortableContext>
        )}
      </div>
    </div>
  );
}

function ScrumStatusZone({
  zoneId,
  columnId,
  status,
}: {
  zoneId: string;
  columnId: string;
  status: ActivityStatus;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: zoneId,
    data: { type: 'zone', columnId, statusId: status.id },
  });
  return (
    <div
      ref={setNodeRef}
      style={{
        flex: 1,
        minHeight: 72,
        background: isOver ? KANBAN_DRAG_ZONE_OVER_BG : KANBAN_DRAG_ZONE_BG,
        border: isOver ? KANBAN_DRAG_ZONE_OVER_BORDER : KANBAN_DRAG_ZONE_BORDER,
        borderRadius: 6,
        padding: 8,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        transition: 'all 0.15s',
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 600, color: isOver ? '#1D4ED8' : '#344054', textAlign: 'center' }}>
        {status.name}
      </div>
      <div style={{ fontSize: 12, color: isOver ? '#2563EB' : '#9CA3AF' }}>Drop here</div>
    </div>
  );
}
