import { useEffect, useState, type CSSProperties } from 'react';
import { centeredContentColumnStyle } from '../../../../shared/layout/contentWidth';
import { fetchSprintMetrics, fetchSprintMetricsOverview } from '../api/scrum-api';
import { apiMetricsToPerformanceSnapshot, apiOverviewToBoardMetrics } from '../lib/scrum-metrics-adapter';
import type { BoardMetricsOverview, SprintPerformanceSnapshot } from '../lib/scrum-metrics-types';
import type { UserSelectorOption } from '../../../../shared/components/UserSelector';
import type { ScrumSprint, ScrumTeamMember } from '../lib/scrum-types';
import MetricsOverviewKpis from './metrics/MetricsOverviewKpis';
import MetricsUnitSelector from './metrics/MetricsUnitSelector';
import SprintMetricsBoardCard from './metrics/SprintMetricsBoardCard';
import type { MetricsDisplayUnit } from '../lib/scrum-metrics-unit';

type Props = {
  boardId: string;
  sprints: ScrumSprint[];
  team: ScrumTeamMember[];
  workspaceId: string;
  storyPointsFieldId: string | null;
  assigneePickerUsers: UserSelectorOption[];
  selectedActivityId?: string | null;
  onActivityClick?: (activityId: string) => void;
};

export default function ScrumMetricsView({
  boardId,
  sprints,
  team,
  workspaceId,
  storyPointsFieldId,
  assigneePickerUsers,
  selectedActivityId = null,
  onActivityClick,
}: Props) {
  const [overview, setOverview] = useState<BoardMetricsOverview | null>(null);
  const [performanceBySprint, setPerformanceBySprint] = useState<Record<string, SprintPerformanceSnapshot>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metricsUnit, setMetricsUnit] = useState<MetricsDisplayUnit>('activities');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const overviewDto = await fetchSprintMetricsOverview(boardId);
        if (cancelled) return;
        setOverview(apiOverviewToBoardMetrics(overviewDto));

        const entries = await Promise.all(
          sprints.map(async (sprint) => {
            const dto = await fetchSprintMetrics(sprint.id);
            return [sprint.id, apiMetricsToPerformanceSnapshot(dto)] as const;
          }),
        );
        if (cancelled) return;
        setPerformanceBySprint(Object.fromEntries(entries));
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Failed to load sprint metrics');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [boardId, sprints]);

  if (loading) {
    return <p style={{ padding: 24 }}>Loading sprint metrics…</p>;
  }

  if (error || !overview) {
    return <p style={{ padding: 24, color: '#B42318' }}>{error ?? 'Metrics unavailable'}</p>;
  }

  return (
    <div style={pageStyle}>
      <div style={centeredContentColumnStyle}>
        <header style={headerRowStyle}>
          <div>
            <h2 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 600 }}>Sprint Metrics Overview</h2>
            <p style={{ margin: 0, fontSize: 14, color: '#667085' }}>
              Track your team&apos;s performance across all sprints
            </p>
          </div>
          <MetricsUnitSelector value={metricsUnit} onChange={setMetricsUnit} />
        </header>

        <MetricsOverviewKpis overview={overview} unit={metricsUnit} />

        <section>
          <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 600 }}>All Sprints</h3>
          <p style={{ margin: '0 0 16px', fontSize: 14, color: '#667085' }}>
            Detailed performance metrics for each sprint
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {sprints.map((sprint) => {
              const performance = performanceBySprint[sprint.id];
              if (!performance) return null;
              return (
                <SprintMetricsBoardCard
                  key={sprint.id}
                  sprint={sprint}
                  performance={performance}
                  teamSize={overview.teamSize || team.length}
                  totalTaskCount={performance.typeStats.reduce((s, t) => s + t.count, 0)}
                  workspaceId={workspaceId}
                  storyPointsFieldId={storyPointsFieldId}
                  assigneePickerUsers={assigneePickerUsers}
                  metricsUnit={metricsUnit}
                  selectedActivityId={selectedActivityId}
                  onActivityClick={onActivityClick}
                />
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

const headerRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  gap: 16,
  flexWrap: 'wrap',
};

const pageStyle: CSSProperties = {
  padding: '24px 32px',
  overflow: 'auto',
  flex: 1,
  minHeight: 0,
  background: '#F9FAFB',
  width: '100%',
  boxSizing: 'border-box',
};
