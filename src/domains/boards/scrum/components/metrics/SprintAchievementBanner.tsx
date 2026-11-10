import { Award } from 'lucide-react';
import type { SprintPerformanceSnapshot } from '../../lib/scrum-metrics-types';
import type { ScrumSprint } from '../../lib/scrum-types';
import { metricsAchievementCard, metricsSectionTitle } from './metrics-styles';

type Props = {
  sprint: ScrumSprint;
  performance: SprintPerformanceSnapshot;
};

export default function SprintAchievementBanner({ sprint, performance }: Props) {
  const { velocityPct, completedStoryPoints } = performance;

  return (
    <section style={metricsAchievementCard}>
      <div style={{ display: 'flex', gap: 16 }}>
        <span
          style={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            background: '#12B76A',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Award size={24} color="#fff" />
        </span>
        <div style={{ flex: 1 }}>
          <h3 style={{ ...metricsSectionTitle, marginBottom: 8 }}>Sprint Achievement</h3>
          <p style={{ margin: '0 0 12px', fontSize: 14, color: '#667085', lineHeight: 1.5 }}>
            The team completed {velocityPct.toFixed(0)}% of the planned work, delivering {completedStoryPoints} story points.
            {velocityPct >= 80 && ' Excellent work!'}
            {velocityPct >= 60 && velocityPct < 80 && ' Good progress — keep it up!'}
            {velocityPct < 60 && " There's room for improvement. Let's discuss in the retro."}
          </p>
          {sprint.goal && (
            <div style={{ padding: 12, background: 'var(--ng-surface-panel, #fff)', borderRadius: 8, border: '1px solid #EAECF0' }}>
              <p style={{ margin: 0, fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>Sprint Goal: </span>
                <span style={{ color: '#667085' }}>{sprint.goal}</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
