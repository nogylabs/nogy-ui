import { Award, CheckSquare, Clock, Target, Users } from 'lucide-react';
import type { SprintPerformanceSnapshot } from '../../lib/scrum-metrics-types';
import type { MetricsDisplayUnit } from '../../lib/scrum-metrics-unit';
import type { ScrumSprint } from '../../lib/scrum-types';
import MetricsKpiCard from './MetricsKpiCard';

type Props = {
  sprint: ScrumSprint;
  performance: SprintPerformanceSnapshot;
  teamSize: number;
  totalTaskCount: number;
  unit?: MetricsDisplayUnit;
  layout?: 'ceremony' | 'compact';
};

export default function SprintPerformanceKpiGrid({
  sprint,
  performance,
  teamSize,
  totalTaskCount,
  unit = 'activities',
  layout = 'ceremony',
}: Props) {
  const { completedStoryPoints, totalStoryPoints, taskCompletionPct, velocityPct, completedTasks } =
    performance;
  const completionPct = unit === 'storyPoints' ? velocityPct : taskCompletionPct;
  const size = layout === 'compact' ? 'compact' : 'default';
  const TeamIcon = layout === 'compact' ? Users : CheckSquare;

  const cards = [
    {
      icon: Target,
      iconBg: '#EFF8FF',
      iconColor: '#3B82F6',
      label: 'Velocity',
      value: String(completedStoryPoints),
      sub: layout === 'compact' ? `of ${totalStoryPoints} pts` : `of ${totalStoryPoints} points`,
    },
    {
      icon: Award,
      iconBg: '#ECFDF3',
      iconColor: '#12B76A',
      label: 'Completion',
      value: `${completionPct.toFixed(0)}%`,
      sub:
        unit === 'storyPoints'
          ? `${completedStoryPoints}/${totalStoryPoints} pts`
          : `${completedTasks.length}/${totalTaskCount} tasks`,
    },
    {
      icon: TeamIcon,
      iconBg: '#F4F3FF',
      iconColor: '#7C3AED',
      label: 'Team Size',
      value: String(teamSize),
      sub: 'members',
    },
    {
      icon: Clock,
      iconBg: '#FFF6ED',
      iconColor: '#F59E0B',
      label: 'Duration',
      value: String(sprint.durationWeeks),
      sub: 'weeks',
    },
  ] as const;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: layout === 'compact' ? 10 : 12,
      }}
    >
      {cards.map((c) => (
        <MetricsKpiCard key={c.label} size={size} {...c} />
      ))}
    </div>
  );
}
