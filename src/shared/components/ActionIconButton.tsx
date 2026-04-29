import type { LucideIcon } from 'lucide-react';

interface ActionIconButtonProps {
  icon: LucideIcon;
  onClick: () => void;
  title: string;
  color?: string;
  size?: number;
  disabled?: boolean;
}

export default function ActionIconButton({
  icon: Icon,
  onClick,
  title,
  color = '#667085',
  size = 16,
  disabled = false,
}: ActionIconButtonProps) {
  return (
    <button
      onClick={onClick}
      style={{ ...btnStyle, color, opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
      title={title}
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
