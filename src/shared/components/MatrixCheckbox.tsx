import { Check } from 'lucide-react';

type Props = {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  'aria-label'?: string;
  title?: string;
};

/**
 * Compact matrix cell control — matches primary UI chrome (#111827 / #EAECF0) used by ActionButton black/gray.
 */
export default function MatrixCheckbox({ checked, disabled, onChange, 'aria-label': ariaLabel, title }: Props) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      style={{
        width: 22,
        height: 22,
        borderRadius: 6,
        border: checked ? '2px solid #111827' : '2px solid #D0D5DD',
        background: checked ? '#111827' : '#FFFFFF',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 0,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        boxSizing: 'border-box',
        transition: 'border-color 0.12s ease, background 0.12s ease',
      }}
    >
      {checked ? <Check size={14} strokeWidth={2.5} color="#FFFFFF" aria-hidden /> : null}
    </button>
  );
}
