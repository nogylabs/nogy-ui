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
import { Play, Plus, UserRound, X } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import {
  buildSprintAssigneeFilterOptions,
  isUnassignedFilterId,
  withUnassignedFilterOption,
} from '../lib/scrum-assignee-filters';
import LoadMoreButton from '../../../../shared/components/LoadMoreButton';
import ActionButton from '../../../../shared/components/ActionButton';
import { resolveUserAvatarSrc } from '../../../../shared/avatar/resolveUserAvatarSrc';
import { useUserAvatarObjectUrl } from '../../../../shared/avatar/useUserAvatarObjectUrl';
import type { UserSelectorOption } from '../../../../shared/components/UserSelector';
import type { ScrumSprint, ScrumTask, ScrumTeamMember } from '../lib/scrum-types';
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
  onCreatePlannedSprint: (data: {
    name: string;
    durationWeeks: number;
    goal: string;
    startDate: string;
    endDate: string;
  }) => Promise<void>;
  onStartSprint: (data: {
    name: string;
    durationWeeks: number;
    goal: string;
    startDate: string;
    endDate: string;
  }) => Promise<void>;
  onCloseWithReview: (sprint: ScrumSprint) => void;
  workspaceId: string;
  storyPointsFieldId: string | null;
  assigneeOptions: UserSelectorOption[];
  assigneePickerUsers: UserSelectorOption[];
  onTaskUpdated?: () => void;
  selectedActivityId?: string | null;
  onActivityClick?: (activityId: string) => void;
  backlogAssigneeFilter: Set<string>;
  onToggleBacklogAssigneeFilter: (userId: string) => void;
  sprintAssigneeFilter: Set<string>;
  onToggleSprintAssigneeFilter: (userId: string) => void;
  backlogPagination: ColumnPagination;
  /** Server total for sprint column header; sprint list is always fully loaded (no See More). */
  sprintActivityTotal: number;
  sprintLoading?: boolean;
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
  onCloseWithReview,
  workspaceId,
  storyPointsFieldId,
  assigneeOptions,
  assigneePickerUsers,
  onTaskUpdated,
  selectedActivityId = null,
  onActivityClick,
  backlogAssigneeFilter,
  onToggleBacklogAssigneeFilter,
  sprintAssigneeFilter,
  onToggleSprintAssigneeFilter,
  backlogPagination,
  sprintActivityTotal,
  sprintLoading = false,
}: Props) {
  const [showNewSprint, setShowNewSprint] = useState(false);
  const [showStart, setShowStart] = useState(false);
  const defaultNewName = useMemo(
    () => buildNextSprintName(boardName, sprints.map((s) => s.name)),
    [boardName, sprints],
  );
  const [selectedBacklog, setSelectedBacklog] = useState<Set<string>>(new Set());
  const [selectedSprint, setSelectedSprint] = useState<Set<string>>(new Set());
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const backlogFilterOptions = useMemo(
    () => withUnassignedFilterOption(assigneeOptions),
    [assigneeOptions],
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
    setSelectedBacklog(new Set());
    setSelectedSprint(new Set());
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

    if (over.id === SPRINT_DROP && !inSprint && (activeSprint || planningSprint)) {
      void moveTasks(selectedIds, true);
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
    await onCreatePlannedSprint(data);
    setShowNewSprint(false);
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

  const memberByName = (name: string) => team.find((m) => m.name === name);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden', background: '#F9FAFB' }}>
        <BacklogColumn
          title="Sprint Backlog"
          tasks={backlogTasks}
          team={team}
          selected={selectedBacklog}
          filterAssignees={backlogAssigneeFilter}
          onToggleAssigneeFilter={onToggleBacklogAssigneeFilter}
          filterMemberOptions={backlogFilterOptions}
          pagination={backlogPagination}
          selectedActivityId={selectedActivityId}
          onActivityClick={onActivityClick}
          onToggle={(id) => toggleSet(id, selectedBacklog, setSelectedBacklog)}
          dropId={BACKLOG_DROP}
          actionLabel="Add"
          actionIcon={Plus}
          onAction={() => moveTasks(Array.from(selectedBacklog), true)}
          actionDisabled={selectedBacklog.size === 0 || (!activeSprint && !planningSprint)}
          memberByName={memberByName}
          workspaceId={workspaceId}
          storyPointsFieldId={storyPointsFieldId}
          assigneePickerUsers={assigneePickerUsers}
          onTaskUpdated={onTaskUpdated}
        />
        <SprintColumn
          activeSprint={activeSprint}
          planningSprint={planningSprint}
          tasks={sprintTasks}
          team={team}
          selected={selectedSprint}
          filterAssignees={sprintAssigneeFilter}
          onToggleAssigneeFilter={onToggleSprintAssigneeFilter}
          filterMemberOptions={sprintFilterOptions}
          activityTotal={sprintActivityTotal}
          listLoading={sprintLoading}
          selectedActivityId={selectedActivityId}
          onActivityClick={onActivityClick}
          onToggle={(id) => toggleSet(id, selectedSprint, setSelectedSprint)}
          dropId={SPRINT_DROP}
          onCreateSprint={() => setShowNewSprint(true)}
          onStart={() => setShowStart(true)}
          onCompleteReview={() => activeSprint && onCloseWithReview(activeSprint)}
          onRemove={() => moveTasks(Array.from(selectedSprint), false)}
          removeDisabled={selectedSprint.size === 0}
          memberByName={memberByName}
          workspaceId={workspaceId}
          storyPointsFieldId={storyPointsFieldId}
          assigneePickerUsers={assigneePickerUsers}
          onTaskUpdated={onTaskUpdated}
        />
      </div>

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
          onClose={() => setShowNewSprint(false)}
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
    </DndContext>
  );
}

function formatSprintDateRange(start?: string, end?: string): string | null {
  if (!start && !end) return null;
  const fmt = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  if (start && end) return `${fmt(start)} – ${fmt(end)}`;
  if (start) return fmt(start);
  return end ? fmt(end) : null;
}

function toggleSet(id: string, set: Set<string>, update: (s: Set<string>) => void) {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  update(next);
}

function BacklogColumn({
  title,
  tasks,
  team,
  selected,
  filterAssignees,
  onToggleAssigneeFilter,
  onToggle,
  dropId,
  actionLabel,
  actionIcon: ActionIcon,
  onAction,
  actionDisabled,
  memberByName,
  workspaceId,
  storyPointsFieldId,
  assigneePickerUsers,
  onTaskUpdated,
  filterMemberOptions,
  selectedActivityId,
  onActivityClick,
  pagination,
}: {
  title: string;
  tasks: ScrumTask[];
  team: ScrumTeamMember[];
  selected: Set<string>;
  filterAssignees: Set<string>;
  onToggleAssigneeFilter: (userId: string) => void;
  onToggle: (id: string) => void;
  dropId: string;
  actionLabel: string;
  actionIcon: typeof Plus;
  onAction: () => void;
  actionDisabled: boolean;
  memberByName: (name: string) => ScrumTeamMember | undefined;
  workspaceId: string;
  storyPointsFieldId: string | null;
  assigneePickerUsers: UserSelectorOption[];
  onTaskUpdated?: () => void;
  filterMemberOptions: UserSelectorOption[];
  selectedActivityId?: string | null;
  onActivityClick?: (activityId: string) => void;
  pagination: ColumnPagination;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: dropId });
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
  team,
  selected,
  filterAssignees,
  onToggleAssigneeFilter,
  onToggle,
  dropId,
  onCreateSprint,
  onStart,
  onCompleteReview,
  onRemove,
  removeDisabled,
  memberByName,
  workspaceId,
  storyPointsFieldId,
  assigneePickerUsers,
  onTaskUpdated,
  filterMemberOptions,
  selectedActivityId,
  onActivityClick,
  activityTotal,
  listLoading,
}: {
  activeSprint?: ScrumSprint;
  planningSprint?: ScrumSprint;
  tasks: ScrumTask[];
  team: ScrumTeamMember[];
  selected: Set<string>;
  filterAssignees: Set<string>;
  onToggleAssigneeFilter: (userId: string) => void;
  onToggle: (id: string) => void;
  dropId: string;
  onCreateSprint: () => void;
  onStart: () => void;
  onCompleteReview: () => void;
  onRemove: () => void;
  removeDisabled: boolean;
  memberByName: (name: string) => ScrumTeamMember | undefined;
  workspaceId: string;
  storyPointsFieldId: string | null;
  assigneePickerUsers: UserSelectorOption[];
  onTaskUpdated?: () => void;
  filterMemberOptions: UserSelectorOption[];
  selectedActivityId?: string | null;
  onActivityClick?: (activityId: string) => void;
  activityTotal: number;
  listLoading?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: dropId });
  const storyPoints = tasks.reduce((s, t) => s + t.storyPoints, 0);
  const columnSprint = activeSprint ?? planningSprint;
  const statusBadge = activeSprint ? 'active' : planningSprint ? 'planning' : null;
  const dateRangeLabel = columnSprint ? formatSprintDateRange(columnSprint.startDate, columnSprint.endDate) : null;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <div style={{ padding: '16px 16px 0', borderBottom: '1px solid #EAECF0', background: '#fff' }}>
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
            {dateRangeLabel && (
              <span style={{ fontSize: 13, color: '#667085' }}>{dateRangeLabel}</span>
            )}
          </div>
          <ActionButton
            text="Remove"
            icon={X}
            color="gray"
            onClick={onRemove}
            enabled={!removeDisabled}
          />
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
              <ActionButton text="Create Sprint" icon={Plus} color="black" onClick={onCreateSprint} />
            </div>
          </div>
        )}
      </div>
      <div style={{ padding: 16, borderTop: '1px solid #EAECF0', display: 'flex', justifyContent: 'flex-end', gap: 8, background: '#fff' }}>
        {activeSprint ? (
          <ActionButton text="Complete Sprint" color="black" onClick={onCompleteReview} />
        ) : (
          <ActionButton text="Start Sprint" icon={Play} color="black" onClick={onStart} enabled={!!planningSprint} />
        )}
      </div>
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
  /** Server total after filters (not loaded page size). */
  activityTotal: number;
  storyPoints: number;
  filterAssignees: Set<string>;
  onToggleAssigneeFilter: (userId: string) => void;
  filterMemberOptions: UserSelectorOption[];
  actionLabel?: string;
  actionIcon?: typeof Plus;
  onAction?: () => void;
  actionDisabled?: boolean;
}) {
  const filterActive = filterAssignees.size > 0;

  return (
    <div style={{ padding: hideTitle ? '0 0 12px' : '16px 16px 12px', borderBottom: hideTitle ? 'none' : '1px solid #EAECF0', background: '#fff' }}>
      {!hideTitle && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{title}</h2>
          {actionLabel && ActionIcon && onAction ? (
            <ActionButton text={actionLabel} icon={ActionIcon} color="gray" onClick={onAction} enabled={!actionDisabled} />
          ) : null}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {filterMemberOptions.map((member) => {
            const selected = filterAssignees.has(member.id);
            return (
              <AssigneeFilterAvatar
                key={member.id}
                member={member}
                selected={selected}
                dimmed={filterActive && !selected}
                onClick={() => onToggleAssigneeFilter(member.id)}
              />
            );
          })}
        </div>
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
  const blob = useUserAvatarObjectUrl(isUnassigned ? undefined : member.id, member.avatarFileId ?? undefined);
  const src = isUnassigned
    ? null
    : resolveUserAvatarSrc({ userId: member.id, avatarFileId: member.avatarFileId ?? undefined }, blob);
  const displayName = isUnassigned ? 'Unassigned' : member.fullName?.trim() || member.email;
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2);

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
        <UserRound size={18} color="#667085" aria-hidden />
      ) : src ? (
        <img src={src} alt="" width={32} height={32} style={{ display: 'block', objectFit: 'cover' }} />
      ) : (
        <span style={{ fontSize: 11, fontWeight: 600, color: '#475467', lineHeight: '28px' }}>{initials}</span>
      )}
    </button>
  );
}
