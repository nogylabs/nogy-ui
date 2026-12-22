import type { LucideIcon } from 'lucide-react';

interface ActionIconButtonProps {
  icon: LucideIcon;
  onClick: () => void;
  title: string;
  /** Accessible name when title is a long tooltip (e.g. shared/protected). */
  ariaLabel?: string;
  color?: string;
  size?: number;
  disabled?: boolean;
  className?: string;
}

export default function ActionIconButton({
  icon: Icon,
  onClick,
  title,
  ariaLabel,
  color = '#667085',
  size = 16,
  disabled = false,
  className,
}: ActionIconButtonProps) {
  return (
    <button
      type="button"
      className={className}
      onClick={onClick}
      style={{ ...btnStyle, color, opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
      title={title}
      aria-label={ariaLabel || title}
      disabled={disabled}
    >
      <Icon size={size} />
    </button>
  );
}

const btnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 6,
  borderRadius: 6,
  background: 'transparent',
  border: 'none',
};
