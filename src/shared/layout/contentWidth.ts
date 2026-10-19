/** Matches `/home` hub content column — centered, capped width for KPI grids. */
export const CONTENT_MAX_WIDTH_PX = 1180;

export const centeredContentColumnStyle = {
  width: '100%',
  maxWidth: CONTENT_MAX_WIDTH_PX,
  margin: '0 auto',
  display: 'flex',
  flexDirection: 'column' as const,
  gap: 18,
};
