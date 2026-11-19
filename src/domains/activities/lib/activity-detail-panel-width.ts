/** Shared activity detail (right) panel width — wiki-tree-like resize (NGDEV-403-P1). */

export const ACTIVITY_DETAIL_PANEL_WIDTH_MIN = 420;
export const ACTIVITY_DETAIL_PANEL_WIDTH_MAX = 1200;
export const ACTIVITY_DETAIL_PANEL_WIDTH_KEYBOARD_STEP = 16;

/** Default ≈ Activities 50% split, floored to min. */
export function defaultActivityDetailPanelWidthPx(viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280): number {
  const half = Math.round(viewportWidth * 0.5);
  return clampActivityDetailPanelWidth(half);
}

export function clampActivityDetailPanelWidth(px: number): number {
  if (!Number.isFinite(px)) return defaultActivityDetailPanelWidthPx();
  return Math.min(ACTIVITY_DETAIL_PANEL_WIDTH_MAX, Math.max(ACTIVITY_DETAIL_PANEL_WIDTH_MIN, Math.round(px)));
}

export function parseActivityDetailPanelWidth(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return clampActivityDetailPanelWidth(raw);
  if (typeof raw === 'string' && raw.trim() !== '') {
    const n = Number(raw);
    if (Number.isFinite(n)) return clampActivityDetailPanelWidth(n);
  }
  return null;
}
