import {
  normalizeStatusCategory,
  STATUS_CATEGORY_META,
  statusColorStyles,
  type StatusLabelColorKey,
} from '../../../../shared/lib/statusCategory';

type Props = {
  statusCategory: string | null | undefined;
  /** Workflow status name when API provides it; otherwise category label. */
  statusName?: string | null;
  /** Hex or palette key — same semantics as shared StatusLabel. */
  color?: string | null;
  title?: string;
};

function resolveStatusColors(
  category: ReturnType<typeof normalizeStatusCategory>,
  color: string | null | undefined,
): { background: string; text: string; borderColor: string } {
  const meta = STATUS_CATEGORY_META[category];
  let resolved = statusColorStyles(meta.color);
  let borderColor = resolved.text;
  if (typeof color === 'string' && color.trim()) {
    const c = color.trim();
    if (c.startsWith('#')) {
      resolved = { background: resolved.background, text: c };
      borderColor = c;
    } else {
      const key = c.toLowerCase();
      if (key === 'gray' || key === 'blue' || key === 'green' || key === 'red' || key === 'purple') {
        resolved = statusColorStyles(key as StatusLabelColorKey);
        borderColor = resolved.text;
      }
    }
  }
  return { ...resolved, borderColor };
}

/** Compact plan-row status pill — 10px type to match timeline date meta; colors aligned with StatusLabel. */
export default function PlanStatusChip({ statusCategory, statusName, color, title }: Props) {
  const cat = normalizeStatusCategory(statusCategory);
  const meta = STATUS_CATEGORY_META[cat];
  const label = statusName?.trim() || meta.label;
  const { background, text, borderColor } = resolveStatusColors(cat, color);

  return (
    <span
      title={title || label}
      style={{
        display: 'inline-block',
        padding: '1px 6px',
        borderRadius: 999,
        fontSize: 10,
        fontWeight: 600,
        lineHeight: '14px',
        background,
        color: text,
        border: `1px solid ${borderColor}66`,
        maxWidth: 140,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        verticalAlign: 'middle',
        flexShrink: 0,
      }}
    >
      {label}
    </span>
  );
}
