/** NG-606 — portfolio rollup bridge levels (from API rollupBridge). */
export type RollupBridgeMeta = {
  portfolioId: string;
  portfolioSchemeMinLevel: number;
  childSchemeMaxLevel: number;
};

/** Portfolio scheme leaf (e.g. Epic L0) — no in-workspace child UI; bridge via DnD only. */
export function isPortfolioSchemeLeafRow(
  rowWorkspaceId: string,
  activityTypeLevel: number | null | undefined,
  bridge: RollupBridgeMeta | null,
  portfolioWorkspaceId: string | undefined
): boolean {
  if (!bridge || !portfolioWorkspaceId) return false;
  if (rowWorkspaceId !== portfolioWorkspaceId) return false;
  if (activityTypeLevel == null) return false;
  return activityTypeLevel === bridge.portfolioSchemeMinLevel;
}

export function isCrossWorkspaceBridgeInsideDrop(params: {
  mode: 'before' | 'after' | 'inside';
  draggedWorkspaceId: string;
  targetWorkspaceId: string;
  draggedLevel: number | null;
  targetLevel: number | null;
  bridge: RollupBridgeMeta | null;
}): boolean {
  const { mode, draggedWorkspaceId, targetWorkspaceId, draggedLevel, targetLevel, bridge } = params;
  if (!bridge || mode !== 'inside') return false;
  if (draggedLevel == null || targetLevel == null) return false;
  if (draggedWorkspaceId === targetWorkspaceId) return false;
  return (
    targetWorkspaceId === bridge.portfolioId &&
    draggedWorkspaceId !== bridge.portfolioId &&
    targetLevel === bridge.portfolioSchemeMinLevel &&
    draggedLevel === bridge.childSchemeMaxLevel
  );
}
