import type { WBElement } from './whiteboard-document-adapter';

export type AnchorSide = 'north' | 'east' | 'south' | 'west';

export function getCenter(el: WBElement) {
  return { x: el.x + el.width / 2, y: el.y + el.height / 2 };
}

export function getAnchorPoint(el: WBElement, side: AnchorSide) {
  switch (side) {
    case 'north':
      return { x: el.x + el.width / 2, y: el.y };
    case 'south':
      return { x: el.x + el.width / 2, y: el.y + el.height };
    case 'east':
      return { x: el.x + el.width, y: el.y + el.height / 2 };
    case 'west':
      return { x: el.x, y: el.y + el.height / 2 };
  }
}

export function edgePoint(el: WBElement, angle: number) {
  const hw = el.width / 2;
  const hh = el.height / 2;
  const absCos = Math.abs(Math.cos(angle));
  const absSin = Math.abs(Math.sin(angle));
  let t: number;
  if (hh * absCos <= hw * absSin) {
    t = hh / absSin;
  } else {
    t = hw / absCos;
  }
  return {
    x: el.x + hw + t * Math.cos(angle),
    y: el.y + hh + t * Math.sin(angle),
  };
}

export function pickTargetAnchor(from: WBElement, to: WBElement, fromAnchor: AnchorSide): AnchorSide {
  const p1 = getAnchorPoint(from, fromAnchor);
  const tc = getCenter(to);
  const angle = Math.atan2(tc.y - p1.y, tc.x - p1.x);
  const deg = (angle * 180) / Math.PI;
  if (deg >= -45 && deg < 45) return 'east';
  if (deg >= 45 && deg < 135) return 'south';
  if (deg >= -135 && deg < -45) return 'north';
  return 'west';
}

export function resolveConnectorPoints(
  from: WBElement,
  to: WBElement,
  fromAnchor?: AnchorSide,
  toAnchor?: AnchorSide,
) {
  if (fromAnchor && toAnchor) {
    return { p1: getAnchorPoint(from, fromAnchor), p2: getAnchorPoint(to, toAnchor) };
  }
  if (fromAnchor) {
    const p1 = getAnchorPoint(from, fromAnchor);
    const tc = getCenter(to);
    const angle = Math.atan2(tc.y - p1.y, tc.x - p1.x);
    return { p1, p2: edgePoint(to, angle + Math.PI) };
  }
  if (toAnchor) {
    const p2 = getAnchorPoint(to, toAnchor);
    const fc = getCenter(from);
    const angle = Math.atan2(p2.y - fc.y, p2.x - fc.x);
    return { p1: edgePoint(from, angle), p2 };
  }
  const fc = getCenter(from);
  const tc = getCenter(to);
  const angle = Math.atan2(tc.y - fc.y, tc.x - fc.x);
  return { p1: edgePoint(from, angle), p2: edgePoint(to, angle + Math.PI) };
}
