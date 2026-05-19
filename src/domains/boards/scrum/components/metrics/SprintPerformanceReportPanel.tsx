import type { ReactNode } from 'react';
import type { SprintPerformanceSnapshot } from '../../lib/scrum-metrics-calculations';
import type { ScrumSprint } from '../../lib/scrum-types';
import CommittedPerformanceSection from './CommittedPerformanceSection';
import PerformancePerTypeSection from './PerformancePerTypeSection';
import SprintAchievementBanner from './SprintAchievementBanner';
import SprintPerformanceKpiGrid from './SprintPerformanceKpiGrid';

type Props = {
  sprint: ScrumSprint;
  performance: SprintPerformanceSnapshot;
  teamSize: number;
  totalTaskCount: number;
  title?: string;
  showAchievement?: boolean;
  /** When true, omits the large report title (ceremony supplies {@link CeremonyPhaseHeader}). */
  hideReportHeader?: boolean;
  footer?: ReactNode;
};

export default function SprintPerformanceReportPanel({
  sprint,
  performance,
  teamSize,
  totalTaskCount,
  title = 'Sprint Performance Report',
  showAchievement = true,
  hideReportHeader = false,
  footer,
}: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {!hideReportHeader ? (
        <div>
          <h2 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 600 }}>{title}</h2>
          <p style={{ margin: 0, fontSize: 14, color: '#667085' }}>
            {sprint.name} — {sprint.goal}
          </p>
        </div>
      ) : (
        (sprint.name || sprint.goal) && (
          <p style={{ margin: 0, fontSize: 14, color: '#667085' }}>
            {sprint.name}
            {sprint.goal ? ` — ${sprint.goal}` : ''}
          </p>
        )
      )}

      <SprintPerformanceKpiGrid
        sprint={sprint}
        performance={performance}
        teamSize={teamSize}
        totalTaskCount={totalTaskCount}
        layout="ceremony"
      />

      <PerformancePerTypeSection typeStats={performance.typeStats} />

      <CommittedPerformanceSection committed={performance.committed} />

      {showAchievement && <SprintAchievementBanner sprint={sprint} performance={performance} />}

      {footer}
    </div>
  );
}
