export const STICKY_PRESETS = [
  { bg: '#FEF08A', border: '#EAB308', text: '#713F12' },
  { bg: '#FDA4AF', border: '#F43F5E', text: '#9F1239' },
  { bg: '#86EFAC', border: '#22C55E', text: '#14532D' },
  { bg: '#93C5FD', border: '#3B82F6', text: '#1E3A8A' },
  { bg: '#D8B4FE', border: '#A855F7', text: '#581C87' },
  { bg: '#FED7AA', border: '#F97316', text: '#7C2D12' },
];

export const SHAPE_FILLS = [
  '#DBEAFE', '#DCFCE7', '#FEF3C7', '#F3E8FF',
  '#FEE2E2', '#E0F2FE', '#FFFFFF', '#F1F5F9',
];

export const SHAPE_BORDERS = [
  '#3B82F6', '#22C55E', '#F59E0B', '#A855F7',
  '#EF4444', '#0EA5E9', '#6B7280', '#111827',
];

export const TEXT_COLORS = [
  '#111827', '#374151', '#1E3A8A', '#14532D',
  '#78350F', '#581C87', '#9F1239', '#FFFFFF',
];

export const CARD_ACCENT_PALETTE = [
  { iconColor: '#3B82F6', iconBg: '#DBEAFE' },
  { iconColor: '#22C55E', iconBg: '#DCFCE7' },
  { iconColor: '#A855F7', iconBg: '#F3E8FF' },
  { iconColor: '#F97316', iconBg: '#FED7AA' },
  { iconColor: '#EC4899', iconBg: '#FCE7F3' },
  { iconColor: '#0EA5E9', iconBg: '#E0F2FE' },
  { iconColor: '#14B8A6', iconBg: '#CCFBF1' },
  { iconColor: '#EAB308', iconBg: '#FEF9C3' },
];

export function accentForTitle(title: string) {
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = (hash + title.charCodeAt(i) * (i + 1)) % CARD_ACCENT_PALETTE.length;
  return CARD_ACCENT_PALETTE[hash];
}
