import { Bug, CheckSquare, FileText } from 'lucide-react';
import type { TypePerformanceStat } from '../../lib/scrum-metrics-types';
import type { MetricsDisplayUnit } from '../../lib/scrum-metrics-unit';
import { metricsCard, metricsSectionTitle } from './metrics-styles';
import MetricsProgressBar from './MetricsProgressBar';

const typeIcons = { feature: FileText, story: CheckSquare, task: CheckSquare, bug: Bug };
const typeColors = {
  feature: { bg: '#F4F3FF', text: '#7C3AED' },
  story: { bg: '#EFF8FF', text: '#3B82F6' },
  task: { bg: '#ECFEFF', text: '#06B6D4' },
  bug: { bg: '#FEF3F2', text: '#EF4444' },
};

type Props = {
  typeStats: TypePerformanceStat[];
  unit?: MetricsDisplayUnit;
  compact?: boolean;
  emptyMessage?: string;
};

export default function PerformancePerTypeSection({
  typeStats,
  unit = 'activities',
  compact = false,
  emptyMessage = 'No tasks in this sprint',
}: Props) {
  const body =
    typeStats.length === 0 ? (
      <p style={{ margin: 0, fontSize: 13, color: '#98A2B3', textAlign: 'center', padding: compact ? '24px 0' : '8px 0' }}>
        {emptyMessage}
      </p>
    ) : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 12 : 16 }}>
        {typeStats.map((stat) => {
          const Icon = typeIcons[stat.type];
          const colors = typeColors[stat.type];
          return (
            <div key={stat.type}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: compact ? 4 : 8,
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span
                    style={{
                      width: compact ? 24 : 32,
                      height: compact ? 24 : 32,
                      borderRadius: 6,
                      background: colors.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={compact ? 12 : 16} color={colors.text} />
                  </span>
                  <span style={{ fontSize: compact ? 12 : 14, fontWeight: 500, textTransform: 'capitalize' }}>{stat.type}</span>
                </div>
                <span style={{ fontSize: compact ? 11 : 13, fontWeight: 500, flexShrink: 0 }}>
                  {unit === 'storyPoints'
                    ? `${stat.points}/${stat.totalPoints} pts (${stat.ratePoints.toFixed(0)}%)`
                    : `${stat.completed}/${stat.count} (${stat.rate.toFixed(0)}%)`}
                </span>
              </div>
              <MetricsProgressBar
                value={unit === 'storyPoints' ? stat.ratePoints : stat.rate}
                height={compact ? 6 : 8}
              />
            </div>
          );
        })}
      </div>
    );

  if (compact) {
    return (
      <div>
        <h4 style={{ margin: '0 0 12px', fontSize: 12, fontWeight: 600, color: '#667085', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          Performance per Type
        </h4>
        {body}
      </div>
    );
  }

  return (
    <section style={metricsCard}>
      <h3 style={metricsSectionTitle}>Performance Per Type</h3>
      {body}
    </section>
  );
}
