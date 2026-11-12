import type { CSSProperties, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

type SettingsRowProps = {
  icon: ReactNode;
  label: string;
  value?: string;
  disabled?: boolean;
  danger?: boolean;
  hideChevron?: boolean;
  onClick?: () => void;
};

export default function SettingsRow({
  icon,
  label,
  value,
  disabled,
  danger,
  hideChevron,
  onClick,
}: SettingsRowProps) {
  const clickable = Boolean(onClick) && !disabled;
  return (
    <button
      type="button"
      disabled={!clickable}
      onClick={onClick}
      style={{
        ...rowStyle,
        cursor: clickable ? 'pointer' : 'default',
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <span style={{ color: danger ? '#B42318' : 'var(--ng-fg-muted, #667085)', display: 'inline-flex' }}>{icon}</span>
      <span style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 600, color: danger ? '#B42318' : 'var(--ng-fg, #101828)' }}>
          {label}
        </span>
        {value ? (
          <span style={{ display: 'block', marginTop: 2, fontSize: 13, color: 'var(--ng-fg-muted, #667085)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {value}
          </span>
        ) : null}
      </span>
      {hideChevron || disabled ? null : <ChevronRight size={18} color="var(--ng-focus, #98A2B3)" />}
    </button>
  );
}

const rowStyle: CSSProperties = {
  width: '100%',
  minHeight: 56,
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  padding: '10px 16px',
  border: 0,
  borderBottom: '1px solid var(--ng-border, #F2F4F7)',
  background: 'var(--ng-surface-panel, #FFFFFF)',
  color: 'var(--ng-fg, #101828)',
};
