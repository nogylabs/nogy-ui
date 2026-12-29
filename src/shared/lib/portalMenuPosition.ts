export type PortalMenuAnchorRect = {
  top: number;
  bottom: number;
  left: number;
  width: number;
};

export type PortalMenuPosition = {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  openAbove: boolean;
};

type Options = {
  viewportHeight: number;
  gap?: number;
  minSpace?: number;
  maxMenuHeight?: number;
  minMenuHeight?: number;
  minWidth?: number;
  viewportPad?: number;
};

export function portalMenuPosition(
  rect: PortalMenuAnchorRect,
  {
    viewportHeight,
    gap = 4,
    minSpace = 180,
    maxMenuHeight = 320,
    minMenuHeight = 140,
    minWidth = 220,
    viewportPad = 8,
  }: Options,
): PortalMenuPosition {
  const spaceBelow = viewportHeight - rect.bottom - gap - viewportPad;
  const spaceAbove = rect.top - gap - viewportPad;
  const openBelow = spaceBelow >= minSpace || spaceBelow >= spaceAbove;
  const maxHeight = Math.max(minMenuHeight, Math.min(maxMenuHeight, openBelow ? spaceBelow : spaceAbove));
  const width = Math.max(rect.width, minWidth);
  if (openBelow) {
    return {
      top: rect.bottom + gap,
      left: rect.left,
      width,
      maxHeight,
      openAbove: false,
    };
  }
  return {
    bottom: Math.max(viewportPad, viewportHeight - rect.top + gap),
    left: rect.left,
    width,
    maxHeight,
    openAbove: true,
  };
}
