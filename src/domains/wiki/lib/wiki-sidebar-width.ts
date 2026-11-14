/** NG-773-P7 — desktop Wiki tree sidebar width bounds (px). */
export const WIKI_SIDEBAR_WIDTH_MIN = 240;
export const WIKI_SIDEBAR_WIDTH_DEFAULT = 300;
export const WIKI_SIDEBAR_WIDTH_MAX = 520;
export const WIKI_SIDEBAR_WIDTH_KEYBOARD_STEP = 8;

export function clampWikiSidebarWidth(px: number): number {
  if (!Number.isFinite(px)) return WIKI_SIDEBAR_WIDTH_DEFAULT;
  return Math.min(WIKI_SIDEBAR_WIDTH_MAX, Math.max(WIKI_SIDEBAR_WIDTH_MIN, Math.round(px)));
}

export function parseWikiSidebarWidth(raw: unknown): number {
  if (typeof raw === 'number') return clampWikiSidebarWidth(raw);
  if (typeof raw === 'string' && raw.trim() !== '') {
    const n = Number(raw);
    if (Number.isFinite(n)) return clampWikiSidebarWidth(n);
  }
  return WIKI_SIDEBAR_WIDTH_DEFAULT;
}
