import { ToggleLeft, ToggleRight } from 'lucide-react';
import ActionIconButton from '../ActionIconButton';

type SettingsToggleRowProps = {
  title: string;
  description: string;
  enabled: boolean;
  isReadOnly: boolean;
  onToggle: (enabled: boolean) => void;
  disabled?: boolean;
  disabledTitle?: string;
  compact?: boolean;
};

export default function SettingsToggleRow({
  title,
  description,
  enabled,
  isReadOnly,
  onToggle,
  disabled = false,
  disabledTitle,
  compact = false,
}: SettingsToggleRowProps) {
  const canToggle = !isReadOnly && !disabled;
  const toggle = isReadOnly ? (
    <span style={{ fontSize: 13, color: '#667085' }}>{enabled ? 'Enabled' : 'Disabled'}</span>
  ) : (
    <ActionIconButton
      icon={enabled ? ToggleRight : ToggleLeft}
      onClick={() => canToggle && onToggle(!enabled)}
      title={disabled && disabledTitle ? disabledTitle : enabled ? `Disable: ${title}` : `Enable: ${title}`}
      ariaLabel={title}
      color={enabled ? '#10B981' : '#98A2B3'}
      size={28}
      disabled={!canToggle}
    />
  );

  if (compact) return toggle;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        flexWrap: 'wrap',
        marginBottom: 16,
      }}
    >
      <div style={{ flex: 1, minWidth: 200 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>{title}</div>
        <div style={{ fontSize: 12, color: '#667085', marginTop: 4, lineHeight: 1.45 }}>{description}</div>
      </div>
      {toggle}
    </div>
  );
}
