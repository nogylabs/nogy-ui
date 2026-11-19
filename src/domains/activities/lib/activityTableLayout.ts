/** Minimum column width when many columns are enabled — table scrolls horizontally instead of compressing. */
export const ACTIVITY_TABLE_MIN_COL_PX = 128;

/** Activity key text on cards/rows — matches workspace Activities table Key column. */
export const ACTIVITY_KEY_TEXT_COLOR = '#111827';

/**
 * Legacy fixed Search panel width (pre NGDEV-403-P1).
 * Prefer `useActivityDetailPanelWidth` + flex split (~50% default, resizable).
 */
export const ACTIVITY_SPLIT_DETAIL_PANEL_WIDTH_PX = 620;

/** @deprecated Use dynamic panel width from useActivityDetailPanelWidth. */
export const ACTIVITY_SPLIT_DETAIL_GRID_COLUMNS = `1fr ${ACTIVITY_SPLIT_DETAIL_PANEL_WIDTH_PX}px`;

export function activityTableMinWidth(columnCount: number, extraChromePx = 120): number {
  const cols = Math.max(columnCount, 1);
  return Math.max(960, cols * ACTIVITY_TABLE_MIN_COL_PX + extraChromePx);
}
