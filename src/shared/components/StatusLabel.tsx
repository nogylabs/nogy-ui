import { MOBILE_STATUS_CHIP, normalizeStatusCategory, STATUS_CATEGORY_META, statusColorStyles } from '../lib/statusCategory';

type Props = {
  statusName: string;
  statusCategory: string | null | undefined;
  /** Optional explicit color. Accepts a hex string (e.g. #82B366) or a known color key (gray/blue/green/red/purple). */
  color?: string | null | undefined;
  title?: string;
  /**
   * `chip` — mobile status-category chips.
   * `compact` — same chrome as `default` at ~80% (board cards).
   * Desktop callers keep `default`.
   */
  size?: 'default' | 'chip' | 'compact';
};

const COMPACT = {
  minWidth: 80,
  padding: '3px 8px',
  fontSize: 10,
  fontWeight: 500 as const,
};

export default function StatusLabel({ statusName, statusCategory, color, title, size = 'default' }: Props) {
  const cat = normalizeStatusCategory(statusCategory);
  const meta = STATUS_CATEGORY_META[cat];

  // Prefer an explicit color (status.color) if supplied; otherwise fall back to category mapping.
  let resolved = statusColorStyles(meta.color);
  let borderColor = resolved.text;
  if (typeof color === 'string' && color.trim()) {
    const c = color.trim();
    if (c.startsWith('#')) {
      // Status may store a hex; treat it as text/border and use a subtle category background.
      resolved = { background: resolved.background, text: c };
      borderColor = c;
    } else {
      // color keys from status seeds/settings: gray/blue/green/red/purple
      const key = c.toLowerCase();
      if (key === 'gray' || key === 'blue' || key === 'green' || key === 'red' || key === 'purple') {
        resolved = statusColorStyles(key);
        borderColor = resolved.text;
      }
    }
  }

  const sizing =
    size === 'chip'
      ? {
          minWidth: 0 as number | undefined,
          padding: MOBILE_STATUS_CHIP.padding,
          fontSize: MOBILE_STATUS_CHIP.fontSize,
          fontWeight: MOBILE_STATUS_CHIP.fontWeight,
        }
      : size === 'compact'
        ? COMPACT
        : {
            minWidth: 100,
            padding: '4px 10px',
            fontSize: 12,
            fontWeight: 500 as const,
          };

  return (
    <span
      title={title || meta.label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        minWidth: sizing.minWidth,
        textAlign: 'center',
        padding: sizing.padding,
        borderRadius: 999,
        fontSize: sizing.fontSize,
        fontWeight: sizing.fontWeight,
        background: resolved.background,
        color: resolved.text,
        border: `1px solid ${borderColor}66`,
        maxWidth: '100%',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        verticalAlign: 'middle',
      }}
    >
      {statusName}
    </span>
  );
}

