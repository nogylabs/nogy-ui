import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { UserSelectorOption } from '../../../../../shared/components/UserSelector';
import { fetchSprintActivities, fetchSprintActivitiesHistorical } from '../../api/scrum-api';
import { activityToScrumTask } from '../../lib/scrum-activity-adapter';
import type { SprintPerformanceSnapshot } from '../../lib/scrum-metrics-types';
import type { MetricsDisplayUnit } from '../../lib/scrum-metrics-unit';
import { pickCommittedStats } from '../../lib/scrum-metrics-unit';
import type { ScrumSprint, ScrumTask } from '../../lib/scrum-types';
import ScrumTaskCard from '../ScrumTaskCard';
import CommittedPerformanceSection from './CommittedPerformanceSection';
import { metricsCard } from './metrics-styles';
import PerformancePerTypeSection from './PerformancePerTypeSection';
import SprintPerformanceKpiGrid from './SprintPerformanceKpiGrid';

type Props = {
  sprint: ScrumSprint;
  performance: SprintPerformanceSnapshot;
  teamSize: number;
  totalTaskCount: number;
  workspaceId: string;
  storyPointsFieldId: string | null;
  assigneePickerUsers: UserSelectorOption[];
  metricsUnit: MetricsDisplayUnit;
  selectedActivityId?: string | null;
  onActivityClick?: (activityId: string) => void;
};

const statusStyle: Record<ScrumSprint['status'], CSSProperties> = {
  planning: { border: '1px solid #D0D5DD', color: '#475467', background: '#F9FAFB' },
  active: { border: '1px solid #3B82F6', color: '#175CD3', background: '#EFF8FF' },
  completed: { border: '1px solid #12B76A', color: '#027A48', background: '#ECFDF3' },
};

export default function SprintMetricsBoardCard({
  sprint,
  performance,
  teamSize,
  totalTaskCount,
  workspaceId,
  storyPointsFieldId,
  assigneePickerUsers,
  metricsUnit,
  selectedActivityId = null,
  onActivityClick,
}: Props) {
  const committedDisplay = pickCommittedStats(
    performance.committed,
    performance.committedPoints,
    metricsUnit,
  );
  const [expanded, setExpanded] = useState(false);
  const [tasks, setTasks] = useState<ScrumTask[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);

  useEffect(() => {
    if (!expanded) return;
    let cancelled = false;
    setTasksLoading(true);
    setTasksError(null);
    void (async () => {
      try {
        const activities =
          sprint.status === 'completed'
            ? await fetchSprintActivitiesHistorical(sprint.id)
            : await fetchSprintActivities(sprint.id);
        if (cancelled) return;
        setTasks(activities.map((a) => activityToScrumTask(a, sprint.id)));
      } catch (e) {
        if (!cancelled) {
          setTasksError(e instanceof Error ? e.message : 'Failed to load sprint activities');
        }
      } finally {
        if (!cancelled) setTasksLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [expanded, sprint.id, sprint.status]);

  const { completedTasks, incompleteTasks } = useMemo(() => {
    const completed: ScrumTask[] = [];
    const incomplete: ScrumTask[] = [];
    for (const task of tasks) {
      if (task.done) completed.push(task);
      else incomplete.push(task);
    }
    return { completedTasks: completed, incompleteTasks: incomplete };
  }, [tasks]);

  const kpiColumn = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0 }}>
      <div>
        <h4 style={columnHeading}>Overall</h4>
        <SprintPerformanceKpiGrid
          sprint={sprint}
          performance={performance}
          teamSize={teamSize}
          totalTaskCount={totalTaskCount}
          unit={metricsUnit}
          layout="compact"
        />
      </div>
      <PerformancePerTypeSection typeStats={performance.typeStats} unit={metricsUnit} compact />
      <CommittedPerformanceSection committed={committedDisplay} unit={metricsUnit} compact />
    </div>
  );

  return (
    <article style={{ ...metricsCard, padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, flex: 1 }}>{sprint.name}</h3>
        <span
          style={{
            fontSize: 11,
            fontWeight: 500,
            padding: '2px 10px',
            borderRadius: 12,
            ...statusStyle[sprint.status],
          }}
        >
          {sprint.status}
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          style={expandBtnStyle}
          aria-expanded={expanded}
          aria-label={expanded ? 'Collapse sprint activities' : 'Expand sprint activities'}
        >
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          {expanded ? 'Collapse' : 'Expand'}
        </button>
      </div>

      {expanded ? (
        <div style={expandedGridStyle}>
          {kpiColumn}
          <div style={activitiesStackStyle}>
            <ActivityListColumn
              title="Completed"
              tasks={completedTasks}
              loading={tasksLoading}
              error={tasksError}
              emptyHint="No completed activities in this sprint."
              workspaceId={workspaceId}
              storyPointsFieldId={storyPointsFieldId}
              assigneePickerUsers={assigneePickerUsers}
              selectedActivityId={selectedActivityId}
              onActivityClick={onActivityClick}
            />
            <ActivityListColumn
              title="Not completed"
              tasks={incompleteTasks}
              loading={tasksLoading}
              error={tasksError}
              emptyHint="No incomplete activities in this sprint."
              workspaceId={workspaceId}
              storyPointsFieldId={storyPointsFieldId}
              assigneePickerUsers={assigneePickerUsers}
              selectedActivityId={selectedActivityId}
              onActivityClick={onActivityClick}
            />
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 24,
            alignItems: 'start',
          }}
        >
          {kpiColumn}
        </div>
      )}
    </article>
  );
}

function ActivityListColumn({
  title,
  tasks,
  loading,
  error,
  emptyHint,
  workspaceId,
  storyPointsFieldId,
  assigneePickerUsers,
  selectedActivityId,
  onActivityClick,
}: {
  title: string;
  tasks: ScrumTask[];
  loading: boolean;
  error: string | null;
  emptyHint: string;
  workspaceId: string;
  storyPointsFieldId: string | null;
  assigneePickerUsers: UserSelectorOption[];
  selectedActivityId?: string | null;
  onActivityClick?: (activityId: string) => void;
}) {
  return (
    <div style={activitySectionStyle}>
      <h4 style={columnHeading}>
        {title} ({loading ? '…' : tasks.length})
      </h4>
      {loading && <p style={hintStyle}>Loading activities…</p>}
      {error && <p style={{ ...hintStyle, color: '#B42318' }}>{error}</p>}
      {!loading && !error && tasks.length === 0 && <p style={hintStyle}>{emptyHint}</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {tasks.map((task) => (
          <ScrumTaskCard
            key={task.id}
            task={task}
            workspaceId={workspaceId}
            storyPointsFieldId={storyPointsFieldId}
            assigneePickerUsers={assigneePickerUsers}
            selected={false}
            onToggleSelect={() => {}}
            readOnly
            isDetailSelected={selectedActivityId === task.id}
            onCardClick={onActivityClick ? () => onActivityClick(task.id) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

const columnHeading: CSSProperties = {
  margin: '0 0 12px',
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

const expandBtnStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 12px',
  fontSize: 13,
  fontWeight: 500,
  color: '#344054',
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  cursor: 'pointer',
};

const expandedGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 24,
  alignItems: 'start',
};

const activitiesStackStyle: CSSProperties = {
  minWidth: 0,
  maxHeight: 520,
  overflowY: 'auto',
  borderLeft: '1px solid #EAECF0',
  paddingLeft: 20,
  display: 'flex',
  flexDirection: 'column',
  gap: 24,
};

const activitySectionStyle: CSSProperties = {
  minWidth: 0,
};

const hintStyle: CSSProperties = {
  margin: '0 0 12px',
  fontSize: 13,
  color: '#667085',
};
