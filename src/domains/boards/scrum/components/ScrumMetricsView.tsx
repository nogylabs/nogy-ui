import type { CSSProperties } from 'react';
import { centeredContentColumnStyle } from '../../../../shared/layout/contentWidth';
import {
  computeBoardMetricsOverview,
  computeSprintPerformance,
  tasksForSprint,
} from '../lib/scrum-metrics-calculations';
import type { ScrumSprint, ScrumTask, ScrumTeamMember } from '../lib/scrum-types';
import MetricsOverviewKpis from './metrics/MetricsOverviewKpis';
import SprintMetricsBoardCard from './metrics/SprintMetricsBoardCard';

type Props = {
  sprints: ScrumSprint[];
  tasks: ScrumTask[];
  team: ScrumTeamMember[];
};

export default function ScrumMetricsView({ sprints, tasks, team }: Props) {
  const overview = computeBoardMetricsOverview(sprints, tasks, team.length);

  return (
    <div style={pageStyle}>
      <div style={centeredContentColumnStyle}>
        <header>
          <h2 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 600 }}>Sprint Metrics Overview</h2>
          <p style={{ margin: 0, fontSize: 14, color: '#667085' }}>Track your team&apos;s performance across all sprints</p>
        </header>

        <MetricsOverviewKpis overview={overview} />

        <section>
          <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 600 }}>All Sprints</h3>
          <p style={{ margin: '0 0 16px', fontSize: 14, color: '#667085' }}>Detailed performance metrics for each sprint</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {sprints.map((sprint) => {
              const sprintTasks = tasksForSprint(tasks, sprint.id);
              const performance = computeSprintPerformance(sprintTasks);
              return (
                <SprintMetricsBoardCard
                  key={sprint.id}
                  sprint={sprint}
                  performance={performance}
                  teamSize={team.length}
                  totalTaskCount={sprintTasks.length}
                />
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

const pageStyle: CSSProperties = {
  padding: '24px 32px',
  overflow: 'auto',
  flex: 1,
  minHeight: 0,
  background: '#F9FAFB',
  width: '100%',
  boxSizing: 'border-box',
};
