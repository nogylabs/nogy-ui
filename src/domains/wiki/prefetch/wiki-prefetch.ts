/**
 * NG-749-P4 — shared Wiki Viewer/Editor prefetch with desktop vs mobile policies.
 * Never blocks render; dedupes via loadWikiBlockEditor() cache.
 */
import { loadWikiBlockEditor } from '../lazy/load-wiki-editor';

export type WikiPrefetchSurface = 'desktop' | 'mobile';

export type WikiEditorPrefetchContext = {
  canEdit: boolean;
  surface: WikiPrefetchSurface;
  /** When true, skip network/Save-Data gates (Edit gesture already started). */
  intent?: boolean;
};

type NetworkConnection = {
  saveData?: boolean;
  effectiveType?: string;
  type?: string;
};

function readConnection(): NetworkConnection | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & {
    connection?: NetworkConnection;
    mozConnection?: NetworkConnection;
    webkitConnection?: NetworkConnection;
  };
  return nav.connection || nav.mozConnection || nav.webkitConnection || null;
}

/**
 * Mobile auto idle Editor is allowed only on known Wi‑Fi without Save-Data.
 * Missing API, cellular, or Save-Data ⇒ constrained (conservative Q749P4).
 */
export function isConstrainedMobileConnection(): boolean {
  const c = readConnection();
  if (!c) return true;
  if (c.saveData) return true;
  const link = (c.type || '').toLowerCase();
  if (link && link !== 'wifi') return true;
  if (!link) {
    const t = (c.effectiveType || '').toLowerCase();
    return t !== '4g'; // without type=, only allow when explicitly reported 4g and no saveData — still weak; prefer wifi type
  }
  return false;
}

/** True when mobile idle Editor prefetch is permitted. */
export function canMobileIdlePrefetchEditor(): boolean {
  const c = readConnection();
  if (!c || c.saveData) return false;
  return (c.type || '').toLowerCase() === 'wifi';
}

/**
 * Defer Editor idle prefetch until after first-paint / read path.
 * `requestIdleCallback` alone can fire within ms of interactive in headless/desktop
 * and would pull Toast onto "view" — use a minimum delay, then idle.
 */
const EDITOR_IDLE_MIN_DELAY_MS = 2500;

function scheduleIdle(fn: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  let ricId: number | null = null;
  const delayId = window.setTimeout(() => {
    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;
    if (typeof ric === 'function') {
      ricId = ric(() => fn(), { timeout: 2000 });
    } else {
      fn();
    }
  }, EDITOR_IDLE_MIN_DELAY_MS);
  return () => {
    window.clearTimeout(delayId);
    if (ricId != null) window.cancelIdleCallback?.(ricId);
  };
}

/**
 * Edit-intent: pointerdown/focus on Edit — always allowed when canEdit
 * (overlaps gesture; does not wait for idle / connection).
 */
export function prefetchWikiEditorOnIntent(ctx: WikiEditorPrefetchContext): Promise<unknown> {
  if (!ctx.canEdit) return Promise.resolve();
  return loadWikiBlockEditor();
}

/**
 * Optional gated idle Editor prefetch (Q749P4.1=C second stage).
 * Desktop: after interactive when canEdit.
 * Mobile: only when not constrained (Save-Data / slow cellular).
 */
export function scheduleWikiEditorIdlePrefetch(ctx: WikiEditorPrefetchContext): () => void {
  if (!ctx.canEdit) return () => undefined;
  // Mobile: Wi‑Fi only (no Save-Data). Cellular / unknown / throttled CDP ⇒ intent-only.
  if (ctx.surface === 'mobile' && !canMobileIdlePrefetchEditor()) {
    return () => undefined;
  }
  return scheduleIdle(() => {
    void loadWikiBlockEditor();
  });
}

/** Viewer route chunk — selective nav warmth (does not pull Editor). */
let viewerInflight: Promise<unknown> | null = null;

export function prefetchWikiViewer(): Promise<unknown> {
  if (!viewerInflight) {
    viewerInflight = import('../pages/WorkspaceWikiPage').catch((err) => {
      viewerInflight = null;
      throw err;
    });
  }
  return viewerInflight;
}
