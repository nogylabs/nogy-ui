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
import ActivityCard from '../../kanban/components/ActivityCard';
import {
  getActivitiesForColumn,
  isColumnExceeded,
  type RankDropIndicator,
} from '../../kanban/lib/kanban-dnd';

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
}: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const sortedColumns = [...columns].sort((a, b) => a.orderIndex - b.orderIndex);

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
  rankDropIndicator,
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
  rankDropIndicator?: RankDropIndicator;
}) {
  const canDrop = draggedActivity
    ? (validStatuses[draggedActivity.id] || []).some((s) => column.statusMapping.includes(s.id))
    : false;
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { type: 'column', columnId: column.id },
    disabled: Boolean(draggedActivity) && !canDrop,
  });
  const doneOnly =
    column.statusMapping.length > 0 &&
    workspaceStatuses
      .filter((s) => column.statusMapping.includes(s.id))
      .every((s) => (s.category || '').toUpperCase() === 'DONE');

  return (
    <div
      ref={setNodeRef}
      style={{
        width: 280,
        minWidth: 280,
        background,
        borderRadius: 8,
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
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #EAECF0' }}>
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{column.name}</h3>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#667085' }}>{activities.length} items</p>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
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
                />
              </div>
            ))
          )}
        </SortableContext>
      </div>
    </div>
  );
}
