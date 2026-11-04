export type PriorityOptionLabelProps = {
  label?: string;
  color?: string | null;
  /** Square swatch size in px (Manage Options modal uses 20). */
  size?: number;
  title?: string;
  /** When true, render only the color swatch (e.g. child activity table). */
  swatchOnly?: boolean;
  /** Swatch before label (default) or after label (board cards). */
  swatchPosition?: 'start' | 'end';
  /**
   * `compact` — ~90% typography/gap vs default (board card footer).
   * Does not change `size` unless the caller also passes a smaller swatch.
   */
  density?: 'default' | 'compact';
};

const DEFAULT_COLOR = '#6C8EBF';

export default function PriorityOptionLabel({
  label = '',
  color,
  size = 20,
  title,
  swatchOnly = false,
  swatchPosition = 'start',
  density = 'default',
}: PriorityOptionLabelProps) {
  const swatch = (color && color.trim()) || DEFAULT_COLOR;
  const tooltip = title || label || undefined;
  const compact = density === 'compact';
  const gap = compact ? 9 : 10;
  const fontSize = compact ? 12 : 13;

  const swatchNode = (
    <span
      aria-hidden={swatchOnly ? undefined : true}
      aria-label={swatchOnly ? tooltip : undefined}
      style={{
        width: size,
        height: size,
        borderRadius: compact ? 3.5 : 4,
        background: swatch,
        flexShrink: 0,
        border: '1px solid rgba(17, 24, 39, 0.08)',
        display: 'inline-block',
      }}
    />
  );

  if (swatchOnly) {
    return (
      <span title={tooltip} style={{ display: 'inline-flex', alignItems: 'center' }}>
        {swatchNode}
      </span>
    );
  }

  const labelNode = label ? (
    <span
      style={{
        fontSize,
        fontWeight: 500,
        color: '#344054',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  ) : null;

  return (
    <span
      title={tooltip}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap,
        minWidth: 0,
        maxWidth: '100%',
      }}
    >
      {swatchPosition === 'end' ? (
        <>
          {labelNode}
          {swatchNode}
        </>
      ) : (
        <>
          {swatchNode}
          {labelNode}
        </>
      )}
    </span>
  );
}
