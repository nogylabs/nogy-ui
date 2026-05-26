export type PriorityOptionLabelProps = {
  label?: string;
  color?: string | null;
  /** Square swatch size in px (Manage Options modal uses 20). */
  size?: number;
  title?: string;
  /** When true, render only the color swatch (e.g. child activity table). */
  swatchOnly?: boolean;
};

const DEFAULT_COLOR = '#6C8EBF';

export default function PriorityOptionLabel({
  label = '',
  color,
  size = 20,
  title,
  swatchOnly = false,
}: PriorityOptionLabelProps) {
  const swatch = (color && color.trim()) || DEFAULT_COLOR;
  const tooltip = title || label || undefined;

  const swatchNode = (
    <span
      aria-hidden={swatchOnly ? undefined : true}
      aria-label={swatchOnly ? tooltip : undefined}
      style={{
        width: size,
        height: size,
        borderRadius: 4,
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

  return (
    <span
      title={tooltip}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        minWidth: 0,
        maxWidth: '100%',
      }}
    >
      {swatchNode}
      {label ? (
        <span
          style={{
            fontSize: 13,
            fontWeight: 500,
            color: '#344054',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      ) : null}
    </span>
  );
}
