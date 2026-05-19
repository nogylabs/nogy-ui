import type { CSSProperties } from 'react';
import type { SprintPerformanceSnapshot } from '../../lib/scrum-metrics-calculations';
import type { ScrumSprint } from '../../lib/scrum-types';
import { metricsCard } from './metrics-styles';
import CommittedPerformanceSection from './CommittedPerformanceSection';
import PerformancePerTypeSection from './PerformancePerTypeSection';
import SprintPerformanceKpiGrid from './SprintPerformanceKpiGrid';

type Props = {
  sprint: ScrumSprint;
  performance: SprintPerformanceSnapshot;
  teamSize: number;
  totalTaskCount: number;
};

const statusStyle: Record<ScrumSprint['status'], CSSProperties> = {
  planning: { border: '1px solid #D0D5DD', color: '#475467', background: '#F9FAFB' },
  active: { border: '1px solid #12B76A', color: '#027A48', background: '#ECFDF3' },
  completed: { border: '1px solid #3B82F6', color: '#175CD3', background: '#EFF8FF' },
};

export default function SprintMetricsBoardCard({ sprint, performance, teamSize, totalTaskCount }: Props) {
  return (
    <article style={{ ...metricsCard, padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{sprint.name}</h3>
        <span style={{ fontSize: 11, fontWeight: 500, padding: '2px 10px', borderRadius: 12, ...statusStyle[sprint.status] }}>
          {sprint.status}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 24,
        }}
      >
        <div>
          <h4 style={columnHeading}>Overall</h4>
          <SprintPerformanceKpiGrid
            sprint={sprint}
            performance={performance}
            teamSize={teamSize}
            totalTaskCount={totalTaskCount}
            layout="compact"
          />
        </div>
        <PerformancePerTypeSection typeStats={performance.typeStats} compact />
        <CommittedPerformanceSection committed={performance.committed} compact />
      </div>
    </article>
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
