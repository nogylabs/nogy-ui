import { MOBILE_STATUS_CHIP, normalizeStatusCategory, STATUS_CATEGORY_META, statusColorStyles } from '../lib/statusCategory';

type Props = {
  statusName: string;
  statusCategory: string | null | undefined;
  /** Optional explicit color. Accepts a hex string (e.g. #82B366) or a known color key (gray/blue/green/red/purple). */
  color?: string | null | undefined;
  title?: string;
  /** `chip` matches the mobile status-category chips. Desktop callers keep the default size. */
  size?: 'default' | 'chip';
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

  return (
    <span
      title={title || meta.label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        minWidth: size === 'chip' ? 0 : 100,
        textAlign: 'center',
        padding: size === 'chip' ? MOBILE_STATUS_CHIP.padding : '4px 10px',
        borderRadius: 999,
        fontSize: size === 'chip' ? MOBILE_STATUS_CHIP.fontSize : 12,
        fontWeight: size === 'chip' ? MOBILE_STATUS_CHIP.fontWeight : 500,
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

