export type PriorityOptionLabelProps = {
  label: string;
  color?: string | null;
  /** Square swatch size in px (Manage Options modal uses 20). */
  size?: number;
  title?: string;
};

const DEFAULT_COLOR = '#6C8EBF';

export default function PriorityOptionLabel({ label, color, size = 20, title }: PriorityOptionLabelProps) {
  const swatch = (color && color.trim()) || DEFAULT_COLOR;

  return (
    <span
      title={title || label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        minWidth: 0,
        maxWidth: '100%',
      }}
    >
      <span
        aria-hidden
        style={{
          width: size,
          height: size,
          borderRadius: 4,
          background: swatch,
          flexShrink: 0,
          border: '1px solid rgba(17, 24, 39, 0.08)',
        }}
      />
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
    </span>
  );
}
