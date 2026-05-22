import type { CSSProperties } from 'react';

export const metricsCard: CSSProperties = {
  padding: 16,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#fff',
};

export const metricsSectionTitle: CSSProperties = {
  margin: '0 0 16px',
  fontSize: 16,
  fontWeight: 600,
};

export const metricsColumnHeading: CSSProperties = {
  margin: '0 0 12px',
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

export const metricsAchievementCard: CSSProperties = {
  ...metricsCard,
  background: 'linear-gradient(135deg, #F0FDF4 0%, #EFF8FF 100%)',
  borderColor: '#A6F4C5',
};
