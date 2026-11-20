import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { Play, Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildSprintAssigneeFilterOptions,
  isUnassignedFilterId,
  withUnassignedFilterOption,
} from '../lib/scrum-assignee-filters';
import LoadMoreButton from '../../../../shared/components/LoadMoreButton';
import ActionButton from '../../../../shared/components/ActionButton';
import ConfirmActionModal from '../../../../shared/components/ConfirmActionModal';
import LetterFaceBadge from '../../../../shared/avatar/LetterFaceBadge';
import UserFaceAvatar from '../../../../shared/avatar/UserFaceAvatar';
import type { UserSelectorOption } from '../../../../shared/components/UserSelector';
import type { ScrumSprint, ScrumTask, ScrumTeamMember } from '../lib/scrum-types';
import { formatSprintDateRange } from '../lib/sprint-date-format';
import ScrumTaskCard from './ScrumTaskCard';
import { buildNextSprintName } from '../lib/sprint-name';
import StartSprintModal from './modals/StartSprintModal';

const BACKLOG_DROP = 'scrum-drop-backlog';
const SPRINT_DROP = 'scrum-drop-sprint';

type Props = {
  boardName: string;
  sprints: ScrumSprint[];
  backlogTasks: ScrumTask[];
  sprintTasks: ScrumTask[];
  team: ScrumTeamMember[];
  planningSprint?: ScrumSprint;
  activeSprint?: ScrumSprint;
  onAddToSprint: (activityIds: string[]) => Promise<void>;
  onRemoveFromSprint: (activityIds: string[]) => Promise<void>;
  onCreatePlannedSprint: (
    data: {
      name: string;
      durationWeeks: number;
      goal: string;
      startDate: string;
      endDate: string;
    },
    activityIds?: string[],
  ) => Promise<void>;
  onStartSprint: (data: {
    name: string;
    durationWeeks: number;
    goal: string;
    startDate: string;
    endDate: string;
  }) => Promise<void>;
  onDeletePlannedSprint: () => Promise<void>;
  onCloseWithReview: (sprint: ScrumSprint) => void;
  workspaceId: string;
  storyPointsFieldId: string | null;
  assigneePickerUsers: UserSelectorOption[];
  onTaskUpdated?: () => void;
  selectedActivityId?: string | null;
  onActivityClick?: (activityId: string) => void;
  backlogPagination: ColumnPagination;
  /** Server total for sprint column header; sprint list is always fully loaded (no See More). */
  sprintActivityTotal: number;
  sprintLoading?: boolean;
  /** Shared with toolbar assignee filter (NG-604 Ph4). */
  assigneeFilterIds: string[];
  onToggleAssigneeFilter: (userId: string) => void;
  /** Unified selection for toolbar Actions (Clone + Archive) — NG-715-P10. */
  isTaskSelected: (id: string) => boolean;
  onTaskSelectionToggle: (id: string) => void;
  onClearTaskSelection: () => void;
  /** When false, backlog↔sprint drag and sprint create/start/delete are off. */
  canManageBoards?: boolean;
  canEditTasks?: boolean;
  canAssignTasks?: boolean;
};

type ColumnPagination = {
  visibleCount: number;
  total: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
};

export default function ScrumBacklogView({
  boardName,
  sprints,
  backlogTasks,
  sprintTasks,
  team,
  planningSprint,
  activeSprint,
  onAddToSprint,
  onRemoveFromSprint,
  onCreatePlannedSprint,
  onStartSprint,
  onDeletePlannedSprint,
  onCloseWithReview,
  workspaceId,
  storyPointsFieldId,
  assigneePickerUsers,
  onTaskUpdated,
  selectedActivityId = null,
  onActivityClick,
  backlogPagination,
  sprintActivityTotal,
  sprintLoading = false,
  assigneeFilterIds,
  onToggleAssigneeFilter,
  isTaskSelected,
  onTaskSelectionToggle,
  onClearTaskSelection,
  canManageBoards = true,
  canEditTasks = true,
  canAssignTasks = true,
}: Props) {
  const cardsReadOnly = !canEditTasks && !canAssignTasks;
  const [showNewSprint, setShowNewSprint] = useState(false);
  const [showStart, setShowStart] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingSprint, setDeletingSprint] = useState(false);
  /** Activity ids to add after New Sprint confirm (drag onto empty sprint column). */
  const [pendingAddAfterCreate, setPendingAddAfterCreate] = useState<string[] | null>(null);
  const defaultNewName = useMemo(
    () => buildNextSprintName(boardName, sprints.map((s) => s.name)),
    [boardName, sprints],
  );
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  const selectedBacklog = new Set(backlogTasks.filter((t) => isTaskSelected(t.id)).map((t) => t.id));
  const selectedSprint = new Set(sprintTasks.filter((t) => isTaskSelected(t.id)).map((t) => t.id));

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const assigneeFilterSet = useMemo(() => new Set(assigneeFilterIds), [assigneeFilterIds]);
  const backlogFilterOptions = useMemo(
    () =>
      withUnassignedFilterOption(buildSprintAssigneeFilterOptions(backlogTasks, assigneePickerUsers)),
    [backlogTasks, assigneePickerUsers],
  );
  const sprintFilterOptions = useMemo(
    () =>
      withUnassignedFilterOption(buildSprintAssigneeFilterOptions(sprintTasks, assigneePickerUsers)),
    [sprintTasks, assigneePickerUsers],
  );

  const moveTasks = async (ids: string[], toSprint: boolean) => {
    if (ids.length === 0) return;
    if (toSprint) {
      if (!activeSprint && !planningSprint) return;
      await onAddToSprint(ids);
    } else {
      await onRemoveFromSprint(ids);
    }
    onClearTaskSelection();
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null);
    const { active, over } = event;
    if (!over) return;
    const task =
      backlogTasks.find((t) => t.id === active.id) ?? sprintTasks.find((t) => t.id === active.id);
    if (!task) return;
    const inSprint = sprintTasks.some((t) => t.id === task.id);
    const selectedIds = inSprint
      ? selectedSprint.has(task.id)
        ? Array.from(selectedSprint)
        : [task.id]
      : selectedBacklog.has(task.id)
        ? Array.from(selectedBacklog)
        : [task.id];

    if (over.id === SPRINT_DROP && !inSprint) {
      if (activeSprint || planningSprint) {
        void moveTasks(selectedIds, true);
      } else {
        setPendingAddAfterCreate(selectedIds);
        setShowNewSprint(true);
      }
    } else if (over.id === BACKLOG_DROP && inSprint) {
      void moveTasks(selectedIds, false);
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const dragTask =
    activeDragId
      ? backlogTasks.find((t) => t.id === activeDragId) ?? sprintTasks.find((t) => t.id === activeDragId)
      : null;
  const dragInSprint = dragTask ? sprintTasks.some((t) => t.id === dragTask.id) : false;
  const dragCount = (() => {
    if (!dragTask) return 1;
    if (dragInSprint) return selectedSprint.has(dragTask.id) ? selectedSprint.size : 1;
    return selectedBacklog.has(dragTask.id) ? selectedBacklog.size : 1;
  })();

  const handleCreateSprint = async (data: {
    name: string;
    durationWeeks: number;
    goal: string;
    startDate: string;
    endDate: string;
  }) => {
    const ids = pendingAddAfterCreate ?? undefined;
    await onCreatePlannedSprint(data, ids);
    setPendingAddAfterCreate(null);
    setShowNewSprint(false);
    if (ids?.length) onClearTaskSelection();
  };

  const handleStartSprint = async (data: {
    name: string;
    durationWeeks: number;
    goal: string;
    startDate: string;
    endDate: string;
  }) => {
    if (!planningSprint) return;
    await onStartSprint(data);
    setShowStart(false);
  };

  const backlogBody = (
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden', background: '#F9FAFB' }}>
        <BacklogColumn
          title="Sprint Backlog"
          tasks={backlogTasks}
          selected={selectedBacklog}
          filterAssignees={assigneeFilterSet}
          onToggleAssigneeFilter={onToggleAssigneeFilter}
          filterMemberOptions={backlogFilterOptions}
          pagination={backlogPagination}
          selectedActivityId={selectedActivityId}
          onActivityClick={onActivityClick}
          onToggle={onTaskSelectionToggle}
          dropId={BACKLOG_DROP}
          actionLabel="Add"
          actionIcon={Plus}
          onAction={() => moveTasks(Array.from(selectedBacklog), true)}
          actionDisabled={
            !canManageBoards || selectedBacklog.size === 0 || (!activeSprint && !planningSprint)
          }
          workspaceId={workspaceId}
          storyPointsFieldId={storyPointsFieldId}
          assigneePickerUsers={assigneePickerUsers}
          onTaskUpdated={onTaskUpdated}
          readOnly={cardsReadOnly || !canManageBoards}
        />
        <SprintColumn
          activeSprint={activeSprint}
          planningSprint={planningSprint}
          tasks={sprintTasks}
          selected={selectedSprint}
          filterAssignees={assigneeFilterSet}
          onToggleAssigneeFilter={onToggleAssigneeFilter}
          filterMemberOptions={sprintFilterOptions}
          activityTotal={sprintActivityTotal}
          listLoading={sprintLoading}
          selectedActivityId={selectedActivityId}
          onActivityClick={onActivityClick}
          onToggle={onTaskSelectionToggle}
          dropId={SPRINT_DROP}
          onCreateSprint={canManageBoards ? () => setShowNewSprint(true) : undefined}
          onStart={canManageBoards ? () => setShowStart(true) : undefined}
          onCompleteReview={
            canManageBoards ? () => activeSprint && onCloseWithReview(activeSprint) : undefined
          }
          onRemove={
            canManageBoards
              ? () => {
                  if (planningSprint) setShowDeleteConfirm(true);
                }
              : undefined
          }
          removeDisabled={!planningSprint || Boolean(activeSprint)}
          workspaceId={workspaceId}
          storyPointsFieldId={storyPointsFieldId}
          assigneePickerUsers={assigneePickerUsers}
          onTaskUpdated={onTaskUpdated}
          readOnly={cardsReadOnly || !canManageBoards}
        />
      </div>
  );

  return canManageBoards ? (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      {backlogBody}

      <DragOverlay>
        {dragTask ? (
          <ScrumTaskCard
            task={dragTask}
            workspaceId={workspaceId}
            storyPointsFieldId={storyPointsFieldId}
            assigneePickerUsers={assigneePickerUsers}
            selected
            onToggleSelect={() => {}}
            dragCount={dragCount}
            onUpdated={onTaskUpdated}
            isDetailSelected={dragTask.id === selectedActivityId}
          />
        ) : null}
      </DragOverlay>

      {showNewSprint && (
        <StartSprintModal
          mode="new"
          defaultName={defaultNewName}
          defaultGoal=""
          onClose={() => {
            setPendingAddAfterCreate(null);
            setShowNewSprint(false);
          }}
          onStart={handleCreateSprint}
        />
      )}
      {showStart && planningSprint && (
        <StartSprintModal
          mode="start"
          defaultName={planningSprint.name}
          defaultGoal={planningSprint.goal}
          onClose={() => setShowStart(false)}
          onStart={handleStartSprint}
        />
      )}
      <ConfirmActionModal
        open={showDeleteConfirm}
        title="Delete sprint?"
        message={
          planningSprint
            ? `Delete planned sprint “${planningSprint.name}”? Activities return to the backlog.`
            : 'Delete this planned sprint?'
        }
        confirmLabel="Delete sprint"
        loading={deletingSprint}
        onCancel={() => !deletingSprint && setShowDeleteConfirm(false)}
        onConfirm={() => {
          void (async () => {
            setDeletingSprint(true);
            try {
              await onDeletePlannedSprint();
              setShowDeleteConfirm(false);
            } finally {
              setDeletingSprint(false);
            }
          })();
        }}
      />
    </DndContext>
  ) : (
    backlogBody
  );
}

function BacklogColumn({
  title,
  tasks,
  selected,
  filterAssignees,
  onToggleAssigneeFilter,
  filterMemberOptions,
  onToggle,
  dropId,
  actionLabel,
  actionIcon: ActionIcon,
  onAction,
  actionDisabled,
  workspaceId,
  storyPointsFieldId,
  assigneePickerUsers,
  onTaskUpdated,
  selectedActivityId,
  onActivityClick,
  pagination,
  readOnly = false,
}: {
  title: string;
  tasks: ScrumTask[];
  selected: Set<string>;
  filterAssignees: Set<string>;
  onToggleAssigneeFilter: (userId: string) => void;
  filterMemberOptions: UserSelectorOption[];
  onToggle: (id: string) => void;
  dropId: string;
  actionLabel: string;
  actionIcon: typeof Plus;
  onAction: () => void;
  actionDisabled: boolean;
  workspaceId: string;
  storyPointsFieldId: string | null;
  assigneePickerUsers: UserSelectorOption[];
  onTaskUpdated?: () => void;
  selectedActivityId?: string | null;
  onActivityClick?: (activityId: string) => void;
  pagination: ColumnPagination;
  readOnly?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: dropId, disabled: readOnly });
  const storyPoints = tasks.reduce((s, t) => s + t.storyPoints, 0);

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', borderRight: '1px solid #EAECF0', minWidth: 0 }}>
      <ColumnHeader
        title={title}
        activityTotal={pagination.total}
        storyPoints={storyPoints}
        filterAssignees={filterAssignees}
        onToggleAssigneeFilter={onToggleAssigneeFilter}
        filterMemberOptions={filterMemberOptions}
        actionLabel={actionLabel}
        actionIcon={ActionIcon}
        onAction={onAction}
        actionDisabled={actionDisabled}
      />
      <div
        ref={setNodeRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: 16,
          background: isOver ? '#EFF8FF' : 'transparent',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {tasks.map((t) => (
            <ScrumTaskCard
              key={t.id}
              task={t}
              workspaceId={workspaceId}
              storyPointsFieldId={storyPointsFieldId}
              assigneePickerUsers={assigneePickerUsers}
              selected={selected.has(t.id)}
              onToggleSelect={() => onToggle(t.id)}
              dragCount={selected.has(t.id) ? selected.size : 1}
              onUpdated={onTaskUpdated}
              isDetailSelected={selectedActivityId === t.id}
              onCardClick={onActivityClick ? () => onActivityClick(t.id) : undefined}
              readOnly={readOnly}
            />
          ))}
          {tasks.length === 0 && !pagination.loadingMore && (
            <p style={{ fontSize: 13, color: '#98A2B3', margin: 0 }}>No activities</p>
          )}
        </div>
        {(pagination.total > 0 || pagination.hasMore) && (
          <LoadMoreButton
            visibleCount={pagination.visibleCount}
            totalCount={pagination.total}
            loading={pagination.loadingMore}
            disabled={!pagination.hasMore && pagination.visibleCount >= pagination.total}
            onLoadMore={pagination.onLoadMore}
          />
        )}
      </div>
    </div>
  );
}

function SprintColumn({
  activeSprint,
  planningSprint,
  tasks,
  selected,
  filterAssignees,
  onToggleAssigneeFilter,
  filterMemberOptions,
  onToggle,
  dropId,
  onCreateSprint,
  onStart,
  onCompleteReview,
  onRemove,
  removeDisabled,
  workspaceId,
  storyPointsFieldId,
  assigneePickerUsers,
  onTaskUpdated,
  selectedActivityId,
  onActivityClick,
  activityTotal,
  listLoading,
  readOnly = false,
}: {
  activeSprint?: ScrumSprint;
  planningSprint?: ScrumSprint;
  tasks: ScrumTask[];
  selected: Set<string>;
  filterAssignees: Set<string>;
  onToggleAssigneeFilter: (userId: string) => void;
  filterMemberOptions: UserSelectorOption[];
  onToggle: (id: string) => void;
  dropId: string;
  onCreateSprint?: () => void;
  onStart?: () => void;
  onCompleteReview?: () => void;
  onRemove?: () => void;
  removeDisabled: boolean;
  workspaceId: string;
  storyPointsFieldId: string | null;
  assigneePickerUsers: UserSelectorOption[];
  onTaskUpdated?: () => void;
  selectedActivityId?: string | null;
  onActivityClick?: (activityId: string) => void;
  activityTotal: number;
  listLoading?: boolean;
  readOnly?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: dropId, disabled: readOnly });
  const storyPoints = tasks.reduce((s, t) => s + t.storyPoints, 0);
  const columnSprint = activeSprint ?? planningSprint;
  const statusBadge = activeSprint ? 'active' : planningSprint ? 'planning' : null;
  const dateRangeLabel = columnSprint
    ? formatSprintDateRange(columnSprint.startDate, columnSprint.endDate) ?? 'No dates defined'
    : null;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <div style={{ padding: '16px 16px 0', borderBottom: '1px solid #EAECF0', background: 'var(--ng-surface-panel, #fff)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
                {columnSprint ? columnSprint.name : 'No sprint'}
              </h2>
              {statusBadge && (
                <span
                  style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 4,
                    border: `1px solid ${statusBadge === 'active' ? '#12B76A' : '#98A2B3'}`,
                    color: statusBadge === 'active' ? '#027A48' : '#475467',
                  }}
                >
                  {statusBadge}
                </span>
              )}
            </div>
            {columnSprint && dateRangeLabel && (
              <span style={{ fontSize: 13, color: '#667085' }}>{dateRangeLabel}</span>
            )}
          </div>
          {columnSprint && (onRemove || onStart) ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {onRemove ? (
                <ActionButton
                  text="Remove"
                  icon={X}
                  color="gray"
                  onClick={onRemove}
                  enabled={!removeDisabled}
                />
              ) : null}
              {planningSprint && !activeSprint && onStart ? (
                <ActionButton text="Start Sprint" icon={Play} color="black" onClick={onStart} />
              ) : null}
            </div>
          ) : null}
        </div>
        <ColumnHeader
          title=""
          hideTitle
          activityTotal={activityTotal}
          storyPoints={storyPoints}
          filterAssignees={filterAssignees}
          onToggleAssigneeFilter={onToggleAssigneeFilter}
          filterMemberOptions={filterMemberOptions}
        />
      </div>
      <div
        ref={setNodeRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: 16,
          background: isOver ? '#EFF8FF' : '#fff',
        }}
      >
        {columnSprint ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {tasks.map((t) => (
              <ScrumTaskCard
                key={t.id}
                task={t}
                workspaceId={workspaceId}
                storyPointsFieldId={storyPointsFieldId}
                assigneePickerUsers={assigneePickerUsers}
                selected={selected.has(t.id)}
                onToggleSelect={() => onToggle(t.id)}
                dragCount={selected.has(t.id) ? selected.size : 1}
                onUpdated={onTaskUpdated}
                isDetailSelected={selectedActivityId === t.id}
                onCardClick={onActivityClick ? () => onActivityClick(t.id) : undefined}
                readOnly={readOnly}
              />
            ))}
            {tasks.length === 0 && !listLoading && (
              <p style={{ fontSize: 13, color: '#98A2B3', margin: 0 }}>No activities in sprint</p>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#667085' }}>
            <div style={{ textAlign: 'center' }}>
              <p style={{ marginBottom: 16 }}>No sprint yet</p>
              {onCreateSprint ? (
                <ActionButton text="Create Sprint" icon={Plus} color="black" onClick={onCreateSprint} />
              ) : null}
            </div>
          </div>
        )}
      </div>
      {activeSprint && onCompleteReview ? (
        <div style={{ padding: 16, borderTop: '1px solid #EAECF0', display: 'flex', justifyContent: 'flex-end', gap: 8, background: 'var(--ng-surface-panel, #fff)' }}>
          <ActionButton text="Complete Sprint" color="black" onClick={onCompleteReview} />
        </div>
      ) : null}
    </div>
  );
}

function ColumnHeader({
  title,
  hideTitle,
  activityTotal,
  storyPoints,
  filterAssignees,
  onToggleAssigneeFilter,
  filterMemberOptions,
  actionLabel,
  actionIcon: ActionIcon,
  onAction,
  actionDisabled,
}: {
  title: string;
  hideTitle?: boolean;
  activityTotal: number;
  storyPoints: number;
  filterAssignees?: Set<string>;
  onToggleAssigneeFilter?: (userId: string) => void;
  filterMemberOptions?: UserSelectorOption[];
  actionLabel?: string;
  actionIcon?: typeof Plus;
  onAction?: () => void;
  actionDisabled?: boolean;
}) {
  const filterActive = (filterAssignees?.size ?? 0) > 0;
  const showAssigneeChips =
    filterAssignees != null && onToggleAssigneeFilter != null && (filterMemberOptions?.length ?? 0) > 0;

  return (
    <div style={{ padding: hideTitle ? '0 0 12px' : '16px 16px 12px', borderBottom: hideTitle ? 'none' : '1px solid #EAECF0', background: 'var(--ng-surface-panel, #fff)' }}>
      {!hideTitle && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{title}</h2>
          {actionLabel && ActionIcon && onAction ? (
            <ActionButton text={actionLabel} icon={ActionIcon} color="gray" onClick={onAction} enabled={!actionDisabled} />
          ) : null}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        {showAssigneeChips ? (
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {filterMemberOptions!.map((member) => {
              const selected = filterAssignees!.has(member.id);
              return (
                <AssigneeFilterAvatar
                  key={member.id}
                  member={member}
                  selected={selected}
                  dimmed={filterActive && !selected}
                  onClick={() => onToggleAssigneeFilter!(member.id)}
                />
              );
            })}
          </div>
        ) : (
          <span />
        )}
        <div style={{ display: 'flex', gap: 12, fontSize: 13, color: '#667085' }}>
          <span>{activityTotal} Activities</span>
          <span>{storyPoints} Stories</span>
        </div>
      </div>
    </div>
  );
}

function AssigneeFilterAvatar({
  member,
  selected,
  dimmed,
  onClick,
}: {
  member: UserSelectorOption;
  selected: boolean;
  dimmed?: boolean;
  onClick: () => void;
}) {
  const isUnassigned = isUnassignedFilterId(member.id);
  const displayName = isUnassigned ? 'Unassigned' : member.fullName?.trim() || member.email;

  return (
    <button
      type="button"
      onClick={onClick}
      title={displayName}
      aria-label={displayName}
      style={{
        width: 32,
        height: 32,
        borderRadius: '50%',
        padding: 0,
        border: selected ? '2px solid #3B82F6' : '2px solid transparent',
        boxShadow: selected ? '0 0 0 2px #EFF8FF' : 'none',
        opacity: dimmed ? 0.4 : selected ? 1 : 0.85,
        cursor: 'pointer',
        overflow: 'hidden',
        background: isUnassigned ? '#F2F4F7' : '#E4E7EC',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {isUnassigned ? (
        <LetterFaceBadge letter="U" size={28} />
      ) : (
        <UserFaceAvatar
          userId={member.id}
          avatarFileId={member.avatarFileId}
          fullName={member.fullName}
          lifecycleStatus={member.lifecycleStatus}
          size={32}
        />
      )}
    </button>
  );
}
