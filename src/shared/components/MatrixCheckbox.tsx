import { Check, Minus } from 'lucide-react';

type Props = {
  checked: boolean;
  disabled?: boolean;
  /** Header “select all” mixed state */
  indeterminate?: boolean;
  onChange: (next: boolean) => void;
  'aria-label'?: string;
  title?: string;
  /** Compact settings/matrix size (default). */
  size?: 'sm' | 'md';
};

/**
 * Compact matrix / settings-list checkbox — uses organisation primary CTA tokens (NG-756-PX8).
 */
export default function MatrixCheckbox({
  checked,
  disabled,
  indeterminate = false,
  onChange,
  'aria-label': ariaLabel,
  title,
  size = 'sm',
}: Props) {
  const px = size === 'md' ? 20 : 16;
  const icon = size === 'md' ? 13 : 11;
  const showCheck = checked && !indeterminate;

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      onClick={() => !disabled && onChange(indeterminate ? true : !checked)}
      style={{
        width: px,
        height: px,
        borderRadius: 4,
        border:
          showCheck || indeterminate
            ? '1.5px solid var(--ng-primary, #111827)'
            : '1.5px solid var(--ng-border, #D0D5DD)',
        background:
          showCheck || indeterminate ? 'var(--ng-primary, #111827)' : 'var(--ng-surface-panel, #FFFFFF)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 0,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        boxSizing: 'border-box',
        transition: 'border-color 0.12s ease, background 0.12s ease',
        flexShrink: 0,
      }}
    >
      {indeterminate ? (
        <Minus size={icon} strokeWidth={2.5} color="var(--ng-primary-fg, #FFFFFF)" aria-hidden />
      ) : showCheck ? (
        <Check size={icon} strokeWidth={2.5} color="var(--ng-primary-fg, #FFFFFF)" aria-hidden />
      ) : null}
    </button>
  );
}
