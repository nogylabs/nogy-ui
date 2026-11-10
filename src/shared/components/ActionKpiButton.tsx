import type { LucideIcon } from 'lucide-react';

type KpiColor = 'red' | 'blue' | 'gray';

type Props = {
  text: string;
  icon?: LucideIcon;
  kpi: number;
  kpiColor?: KpiColor;
  enabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  title?: string;
};

export default function ActionKpiButton({
  text,
  icon: Icon,
  kpi,
  kpiColor = 'gray',
  enabled = true,
  onClick,
  type = 'button',
  title,
}: Props) {
  const isDisabled = !enabled;
  const kpiStyle = kpiStyles[kpiColor];

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isDisabled}
      title={title}
      style={{
        ...baseStyle,
        ...grayVariant,
        ...(isDisabled ? disabledStyle : null),
      }}
    >
      {Icon ? <Icon size={16} /> : null}
      <span>{text}</span>
      <span style={{ ...kpiBaseStyle, ...kpiStyle }}>{kpi}</span>
    </button>
  );
}

const baseStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  padding: '8px 12px',
  borderRadius: 8,
  border: '1px solid transparent',
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
  transition: 'all 0.15s ease',
  whiteSpace: 'nowrap',
};

const grayVariant: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #FFFFFF)',
  color: 'var(--ng-fg, #111827)',
  borderColor: 'var(--ng-border, #D0D5DD)',
};

const disabledStyle: React.CSSProperties = {
  opacity: 0.5,
  cursor: 'not-allowed',
};

const kpiBaseStyle: React.CSSProperties = {
  borderRadius: 999,
  padding: '2px 8px',
  fontSize: 12,
  fontWeight: 900,
  marginLeft: 4,
};

const kpiStyles: Record<KpiColor, React.CSSProperties> = {
  red: { background: '#FEE2E2', color: '#B91C1C' },
  blue: { background: '#DBEAFE', color: '#1D4ED8' },
  gray: { background: '#F2F4F7', color: '#344054' },
};

