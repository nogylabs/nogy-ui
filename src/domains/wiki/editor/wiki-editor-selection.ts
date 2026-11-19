/** NG-772-P1 — deterministic focus targets after adapter commands. */

export type WikiFocusTarget =
  | { kind: 'block'; blockId: string; place?: 'start' | 'end' | 'click' }
  | { kind: 'before'; blockId: string }
  | { kind: 'after'; blockId: string }
  | { kind: 'none' };

export function focusBlock(blockId: string, place: 'start' | 'end' | 'click' = 'end'): WikiFocusTarget {
  return { kind: 'block', blockId, place };
}

export function focusBefore(blockId: string): WikiFocusTarget {
  return { kind: 'before', blockId };
}

export function focusAfter(blockId: string): WikiFocusTarget {
  return { kind: 'after', blockId };
}

export function focusNone(): WikiFocusTarget {
  return { kind: 'none' };
}
