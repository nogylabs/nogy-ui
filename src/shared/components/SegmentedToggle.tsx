import type { CSSProperties } from 'react';

export type SegmentedToggleItem<T extends string = string> = {
  value: T;
  label: string;
  disabled?: boolean;
};

type Props<T extends string = string> = {
  items: SegmentedToggleItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Disables the whole control (e.g. DEFAULTS / read-only). */
  disabled?: boolean;
  size?: 'sm' | 'md';
  /**
   * Stretch to container width with equal-width segments.
   * Useful for 3+ options (e.g. Auto | Manual | Rollup).
   */
  fullWidth?: boolean;
  'aria-label'?: string;
  style?: CSSProperties;
};

/**
 * Exclusive segmented control for small option sets (2+; e.g. Manual | Rollup, or Auto | Manual | Rollup).
 * Active segment uses primary CTA tokens (`--ng-primary` / `--ng-primary-fg`), same as ActionButton black.
 * Distinct from SegmentedTabs (filter/tab chrome).
 */
export default function SegmentedToggle<T extends string = string>({
  items,
  value,
  onChange,
  disabled = false,
  size = 'sm',
  fullWidth = false,
  'aria-label': ariaLabel = 'Options',
  style,
}: Props<T>) {
  const pad = size === 'md' ? '8px 14px' : fullWidth ? '6px 8px' : '6px 10px';
  const fontSize = size === 'md' ? 13 : 12;

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      style={{
        ...trackStyle,
        ...(fullWidth ? trackFullWidth : null),
        ...style,
      }}
    >
      {items.map((item) => {
        const selected = item.value === value;
        const itemDisabled = disabled || Boolean(item.disabled);
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={itemDisabled}
            onClick={() => {
              if (!itemDisabled) onChange(item.value);
            }}
            style={{
              ...segmentBase,
              ...(fullWidth ? segmentFullWidth : null),
              padding: pad,
              fontSize,
              ...(selected ? segmentSelected : segmentIdle),
              ...(itemDisabled ? segmentDisabled : null),
            }}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

const trackStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  border: '1px solid var(--ng-border, #D0D5DD)',
  borderRadius: 8,
  padding: 2,
  background: 'var(--ng-bg, #FFFFFF)',
  gap: 0,
};

const trackFullWidth: CSSProperties = {
  display: 'flex',
  width: '100%',
};

const segmentBase: CSSProperties = {
  border: 'none',
  borderRadius: 6,
  fontWeight: 500,
  cursor: 'pointer',
  transition: 'background 0.15s ease, color 0.15s ease',
  lineHeight: 1.2,
  whiteSpace: 'nowrap',
};

const segmentFullWidth: CSSProperties = {
  flex: 1,
  textAlign: 'center',
  minWidth: 0,
};

const segmentSelected: CSSProperties = {
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #FFFFFF)',
};

const segmentIdle: CSSProperties = {
  background: 'transparent',
  color: 'var(--ng-fg-muted, #667085)',
};

const segmentDisabled: CSSProperties = {
  cursor: 'default',
  opacity: 0.75,
};
