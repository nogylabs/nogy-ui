import type { WBElement } from './whiteboard-document-adapter';
import type { AnchorSide } from './whiteboard-connector-math';

export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

export function hitElementAt(elements: WBElement[], cx: number, cy: number): WBElement | null {
  const nodes = elements.filter((e) => e.type !== 'connector');
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    const el = nodes[i];
    if (cx >= el.x && cx <= el.x + el.width && cy >= el.y && cy <= el.y + el.height) {
      return el;
    }
  }
  return null;
}

export function anchorAtPoint(
  el: WBElement,
  cx: number,
  cy: number,
  zoom: number,
  threshold = 10,
): AnchorSide | null {
  const t = threshold / zoom;
  const anchors: { side: AnchorSide; x: number; y: number }[] = [
    { side: 'north', x: el.x + el.width / 2, y: el.y },
    { side: 'east', x: el.x + el.width, y: el.y + el.height / 2 },
    { side: 'south', x: el.x + el.width / 2, y: el.y + el.height },
    { side: 'west', x: el.x, y: el.y + el.height / 2 },
  ];
  for (const a of anchors) {
    if (Math.hypot(cx - a.x, cy - a.y) <= t) return a.side;
  }
  return null;
}
