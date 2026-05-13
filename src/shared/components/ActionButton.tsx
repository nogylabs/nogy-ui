import type { LucideIcon } from 'lucide-react';

type ActionButtonColor = 'black' | 'gray' | 'green' | 'danger';

type ActionButtonProps = {
  text: string;
  icon?: LucideIcon;
  color?: ActionButtonColor;
  enabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  title?: string;
  /** Associate submit button with a `<form id="…">` outside the form tree (e.g. modal footer). */
  form?: string;
};

export default function ActionButton({
  text,
  icon: Icon,
  color = 'gray',
  enabled = true,
  onClick,
  type = 'button',
  title,
  form,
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
        ...variant,
        ...(isDisabled ? disabledStyle : null),
      }}
    >
      {Icon ? <Icon size={16} /> : null}
      <span>{text}</span>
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
};

const colorStyles: Record<ActionButtonColor, React.CSSProperties> = {
  black: {
    background: '#111827',
    color: '#FFFFFF',
    borderColor: '#111827',
  },
  gray: {
    background: '#FFFFFF',
    color: '#344054',
    borderColor: '#EAECF0',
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
