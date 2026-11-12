import type { LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import { metricsCard } from './metrics-styles';

type Size = 'default' | 'compact';

type Props = {
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  sub: string;
  size?: Size;
};

export default function MetricsKpiCard({ icon: Icon, iconBg, iconColor, label, value, sub, size = 'default' }: Props) {
  const compact = size === 'compact';
  const valueSize = compact ? 20 : 22;

  return (
    <div style={compact ? compactCard : metricsCard}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <span
          style={{
            width: 40,
            height: 40,
            borderRadius: 8,
            background: iconBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon size={20} color={iconColor} />
        </span>
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: compact ? 12 : 13, color: '#667085' }}>{label}</p>
          <p style={{ margin: '2px 0', fontSize: valueSize, fontWeight: 600, color: '#101828' }}>{value}</p>
          <p style={{ margin: 0, fontSize: compact ? 11 : 12, color: '#98A2B3' }}>{sub}</p>
        </div>
      </div>
    </div>
  );
}

const compactCard: CSSProperties = {
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
};
