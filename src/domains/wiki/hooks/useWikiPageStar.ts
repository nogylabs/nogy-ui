/** UI-only starred state until NG-515 backend. */

function storageKey(pageId: string): string {
  return `wiki-star:${pageId}`;
}

export function isWikiPageStarred(pageId: string): boolean {
  try {
    return localStorage.getItem(storageKey(pageId)) === '1';
  } catch {
    return false;
  }
}

export function toggleWikiPageStarred(pageId: string): boolean {
  const next = !isWikiPageStarred(pageId);
  try {
    if (next) localStorage.setItem(storageKey(pageId), '1');
    else localStorage.removeItem(storageKey(pageId));
  } catch {
    /* ignore */
  }
  return next;
}
