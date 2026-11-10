import type { LucideIcon } from 'lucide-react';

type ActionButtonColor = 'black' | 'gray' | 'green' | 'danger';

type ActionButtonProps = {
  text: string;
  icon?: LucideIcon;
  trailingIcon?: LucideIcon;
  color?: ActionButtonColor;
  size?: 'sm' | 'md';
  enabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  title?: string;
  /** Associate submit button with a `<form id="…">` outside the form tree (e.g. modal footer). */
  form?: string;
  style?: React.CSSProperties;
};

export default function ActionButton({
  text,
  icon: Icon,
  trailingIcon: TrailingIcon,
  color = 'gray',
  size = 'sm',
  enabled = true,
  onClick,
  type = 'button',
  title,
  form,
  style,
}: ActionButtonProps) {
  const isDisabled = !enabled;
  const variant = colorStyles[color];

  return (
    <button
      type={type}
      form={form}
      onClick={onClick}
      disabled={isDisabled}
      title={title}
      style={{
        ...baseStyle,
        ...sizeStyles[size],
        ...variant,
        ...(isDisabled ? disabledStyle : null),
        ...style,
      }}
    >
      {Icon ? <Icon size={size === 'md' ? 16 : 16} /> : null}
      <span>{text}</span>
      {TrailingIcon ? <TrailingIcon size={size === 'md' ? 16 : 16} /> : null}
    </button>
  );
}

const baseStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  borderRadius: 8,
  border: '1px solid transparent',
  fontWeight: 500,
  cursor: 'pointer',
  transition: 'all 0.15s ease',
};

const sizeStyles: Record<'sm' | 'md', React.CSSProperties> = {
  sm: { padding: '8px 12px', fontSize: 13 },
  md: { padding: '10px 20px', fontSize: 14, fontWeight: 600 },
};

const colorStyles: Record<ActionButtonColor, React.CSSProperties> = {
  black: {
    background: 'var(--ng-primary, #111827)',
    color: 'var(--ng-primary-fg, #FFFFFF)',
    borderColor: 'var(--ng-primary, #111827)',
  },
  gray: {
    background: 'var(--ng-surface-panel, #FFFFFF)',
    color: 'var(--ng-fg, #344054)',
    borderColor: 'var(--ng-border, #EAECF0)',
  },
  green: {
    background: '#059669',
    color: '#FFFFFF',
    borderColor: '#059669',
  },
  /** Aligns with `ConfirmDeleteModal` destructive action. */
  danger: {
    background: '#D92D20',
    color: '#FFFFFF',
    borderColor: '#D92D20',
    fontWeight: 600,
  },
};

const disabledStyle: React.CSSProperties = {
  opacity: 0.5,
  cursor: 'not-allowed',
};
