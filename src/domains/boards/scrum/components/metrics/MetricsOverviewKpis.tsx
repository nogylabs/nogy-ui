import { Award, Calendar, Target, Users } from 'lucide-react';
import type { BoardMetricsOverview } from '../../lib/scrum-metrics-types';
import type { MetricsDisplayUnit } from '../../lib/scrum-metrics-unit';
import MetricsKpiCard from './MetricsKpiCard';

type Props = {
  overview: BoardMetricsOverview;
  unit: MetricsDisplayUnit;
};

export default function MetricsOverviewKpis({ overview, unit }: Props) {
  const completionPct =
    unit === 'storyPoints' ? overview.overallCompletionPointsPct : overview.overallCompletionPct;
  const completionSub =
    unit === 'storyPoints' ? 'Story points across all sprints' : 'Activities across all sprints';

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
      <MetricsKpiCard
        icon={Target}
        iconBg="#EFF8FF"
        iconColor="#3B82F6"
        label="Avg Velocity"
        value={overview.avgVelocity.toFixed(1)}
        sub="Story points per sprint"
      />
      <MetricsKpiCard
        icon={Award}
        iconBg="#ECFDF3"
        iconColor="#12B76A"
        label="Completion Rate"
        value={`${completionPct.toFixed(0)}%`}
        sub={completionSub}
      />
      <MetricsKpiCard
        icon={Calendar}
        iconBg="#F4F3FF"
        iconColor="#7C3AED"
        label="Total Sprints"
        value={String(overview.totalSprints)}
        sub={`${overview.completedSprints} completed`}
      />
      <MetricsKpiCard
        icon={Users}
        iconBg="#FFF6ED"
        iconColor="#F59E0B"
        label="Team Size"
        value={String(overview.teamSize)}
        sub="Active members"
      />
    </div>
  );
}
