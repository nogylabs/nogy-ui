import type { WhiteboardViewport } from '../api/whiteboard-api';
import type { WBElement } from './whiteboard-document-adapter';

export const DEFAULT_VIEWPORT: WhiteboardViewport = { x: 0, y: 0, zoom: 1 };

export function screenToCanvas(
  mx: number,
  my: number,
  containerRect: DOMRect,
  viewport: WhiteboardViewport,
) {
  return {
    x: (mx - containerRect.left - viewport.x) / viewport.zoom,
    y: (my - containerRect.top - viewport.y) / viewport.zoom,
  };
}

export function zoomAtPoint(
  viewport: WhiteboardViewport,
  mx: number,
  my: number,
  factor: number,
): WhiteboardViewport {
  const newZoom = Math.min(4, Math.max(0.1, viewport.zoom * factor));
  return {
    zoom: newZoom,
    x: mx - (mx - viewport.x) * (newZoom / viewport.zoom),
    y: my - (my - viewport.y) * (newZoom / viewport.zoom),
  };
}

export function fitElementsToScreen(
  elements: WBElement[],
  containerWidth: number,
  containerHeight: number,
): WhiteboardViewport {
  const nonConnectors = elements.filter((e) => e.type !== 'connector');
  if (nonConnectors.length === 0) return DEFAULT_VIEWPORT;

  const xs = nonConnectors.map((e) => e.x);
  const ys = nonConnectors.map((e) => e.y);
  const x2s = nonConnectors.map((e) => e.x + e.width);
  const y2s = nonConnectors.map((e) => e.y + e.height);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...x2s);
  const maxY = Math.max(...y2s);
  const pad = 80;
  const zoom = Math.min(
    (containerWidth - pad * 2) / (maxX - minX || 1),
    (containerHeight - pad * 2) / (maxY - minY || 1),
    1.5,
  );
  return {
    zoom,
    x: containerWidth / 2 - ((minX + maxX) / 2) * zoom,
    y: containerHeight / 2 - ((minY + maxY) / 2) * zoom,
  };
}
