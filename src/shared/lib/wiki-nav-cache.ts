/** Identity-scoped wiki navigation cache clear hook (NG-734-P17). */

let clearer: (() => void) | null = null;

export function registerWikiNavCacheClearer(fn: (() => void) | null) {
  clearer = fn;
}

export function clearWikiNavigationQueryCache() {
  clearer?.();
}
