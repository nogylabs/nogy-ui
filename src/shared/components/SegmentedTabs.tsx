import type { LucideIcon } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';

export type SegmentedTabItem<T extends string = string> = {
  value: T;
  label: string;
  icon?: LucideIcon;
  /** Optional leading mark, used when a coloured tile is required instead of a Lucide glyph. */
  leading?: ReactNode;
  /** When false, hide icon even if `showIcons` is true. */
  showIcon?: boolean;
  count?: number;
  disabled?: boolean;
};

type Props<T extends string = string> = {
  items: SegmentedTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  showIcons?: boolean;
  showCounts?: boolean;
  /** Optional aria label for the tablist. */
  'aria-label'?: string;
  style?: CSSProperties;
};

/**
 * NG-738 / NGB-079 — sample-style segmented filter tabs:
 * muted gray track + white selected segment, rounded-xl (~12px), optional Lucide + counts.
 */
export default function SegmentedTabs<T extends string = string>({
  items,
  value,
  onChange,
  showIcons = true,
  showCounts = true,
  'aria-label': ariaLabel = 'Filters',
  style,
}: Props<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      style={{ ...trackStyle, ...style }}
    >
      {items.map((item) => {
        const selected = item.value === value;
        const Icon = item.icon;
        const shouldShowIcon = showIcons && item.showIcon !== false && Boolean(Icon);
        const leading = item.showIcon === false ? null : item.leading;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            disabled={item.disabled}
            onClick={() => {
              if (!item.disabled) onChange(item.value);
            }}
            style={{
              ...triggerStyle,
              ...(selected ? triggerSelectedStyle : triggerIdleStyle),
              ...(item.disabled ? triggerDisabledStyle : null),
            }}
          >
            {leading ?? (shouldShowIcon && Icon ? <Icon size={16} aria-hidden style={{ flexShrink: 0 }} /> : null)}
            <span>{item.label}</span>
            {showCounts && item.count !== undefined ? (
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>({item.count})</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

const trackStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'flex-start',
  flexWrap: 'nowrap',
  maxWidth: '100%',
  overflowX: 'auto',
  height: 36,
  padding: 3,
  gap: 0,
  background: '#ececf0',
  color: '#717182',
  borderRadius: 12,
  boxSizing: 'border-box',
};

const triggerStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  height: 'calc(100% - 0px)',
  minHeight: 30,
  padding: '4px 10px',
  border: '1px solid transparent',
  borderRadius: 12,
  fontSize: 13,
  fontWeight: 500,
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: 'color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease',
  background: 'transparent',
  color: '#717182',
};

const triggerSelectedStyle: CSSProperties = {
  background: 'var(--ng-surface-panel, #ffffff)',
  color: '#111827',
  boxShadow: '0 1px 2px rgba(16, 24, 40, 0.06)',
};

const triggerIdleStyle: CSSProperties = {
  background: 'transparent',
  color: '#717182',
};

const triggerDisabledStyle: CSSProperties = {
  opacity: 0.5,
  cursor: 'not-allowed',
};
