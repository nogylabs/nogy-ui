import type { CommittedPerformanceStats } from '../../lib/scrum-metrics-types';
import type { MetricsDisplayUnit } from '../../lib/scrum-metrics-unit';
import { formatBucketValue } from '../../lib/scrum-metrics-unit';
import { metricsCard, metricsSectionTitle } from './metrics-styles';

type Props = {
  committed: CommittedPerformanceStats;
  unit?: MetricsDisplayUnit;
  compact?: boolean;
};

function BarSegment({ width, color, label }: { width: number; color: string; label: number }) {
  if (width <= 0) return null;
  return (
    <div
      style={{
        width: `${width}%`,
        background: color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        fontSize: 11,
        fontWeight: 600,
      }}
    >
      {width > 10 ? label : ''}
    </div>
  );
}

function Legend({ color, text, compact }: { color: string; text: string; compact?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ width: compact ? 12 : 14, height: compact ? 12 : 14, borderRadius: 3, background: color, flexShrink: 0 }} />
      <span style={{ fontSize: compact ? 11 : 13, color: '#667085' }}>{text}</span>
    </div>
  );
}

export default function CommittedPerformanceSection({ committed, unit = 'activities', compact = false }: Props) {
  const { total } = committed;
  const fmt = (n: number) => formatBucketValue(n, unit);
  const body =
    total <= 0 ? (
      <p style={{ margin: 0, fontSize: 13, color: '#98A2B3', textAlign: 'center', padding: compact ? '24px 0' : '8px 0' }}>
        No data available
      </p>
    ) : (
      <>
        <div style={{ display: 'flex', height: compact ? 24 : 32, borderRadius: 6, overflow: 'hidden', marginBottom: compact ? 12 : 16 }}>
          <BarSegment width={committed.committedCompletedPct} color="#12B76A" label={committed.committedCompleted} />
          <BarSegment width={committed.committedNotCompletedPct} color="#EF4444" label={committed.committedNotCompleted} />
          <BarSegment width={committed.creepCompletedPct} color="#3B82F6" label={committed.creepCompleted} />
          <BarSegment width={committed.creepNotCompletedPct} color="#F59E0B" label={committed.creepNotCompleted} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 6 : 10 }}>
          <Legend compact={compact} color="#12B76A" text={`Committed & Completed (${fmt(committed.committedCompleted)})`} />
          <Legend compact={compact} color="#EF4444" text={`Committed & Not Completed (${fmt(committed.committedNotCompleted)})`} />
          <Legend compact={compact} color="#3B82F6" text={`Creep & Completed (${fmt(committed.creepCompleted)})`} />
          <Legend compact={compact} color="#F59E0B" text={`Creep & Not Completed (${fmt(committed.creepNotCompleted)})`} />
        </div>
      </>
    );

  if (compact) {
    return (
      <div>
        <h4 style={{ margin: '0 0 12px', fontSize: 12, fontWeight: 600, color: '#667085', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          Committed Performance
        </h4>
        {body}
      </div>
    );
  }

  return (
    <section style={metricsCard}>
      <h3 style={metricsSectionTitle}>Committed Performance</h3>
      {body}
    </section>
  );
}
