/**
 * NGDEV-682-B4 P3 — one-time copy of legacy `nogira*` browser keys → `nogy*`.
 * Runs before first paint. Copy-if-absent, then remove the old key.
 */

const LOCAL_AND_SESSION_KEYS: ReadonlyArray<readonly [string, string]> = [
  ['nogira.selectedWorkspaceId', 'nogy.selectedWorkspaceId'],
  ['nogira.ui.preferences.v1', 'nogy.ui.preferences.v1'],
  ['nogira.ui.myWork.status-mapping.v1', 'nogy.ui.myWork.status-mapping.v1'],
  ['nogira.myTime.lastActivityId', 'nogy.myTime.lastActivityId'],
  ['nogira.globalSearch.recentQueries', 'nogy.globalSearch.recentQueries'],
  ['nogira.globalSearch.recentItems', 'nogy.globalSearch.recentItems'],
  ['nogira.mobileActivityListQuery', 'nogy.mobileActivityListQuery'],
  ['nogira_last_activity', 'nogy_last_activity'],
  ['nogira_active_challenge_id', 'nogy_active_challenge_id'],
];

function migrateStore(store: Storage, pairs: ReadonlyArray<readonly [string, string]>): void {
  for (const [from, to] of pairs) {
    try {
      const existing = store.getItem(to);
      const legacy = store.getItem(from);
      if (legacy != null && existing == null) {
        store.setItem(to, legacy);
      }
      if (legacy != null) {
        store.removeItem(from);
      }
    } catch {
      // private mode / quota — ignore
    }
  }
}

/** Call once at boot (main.tsx) before React render. */
export function migrateLegacyBrowserStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    migrateStore(window.localStorage, LOCAL_AND_SESSION_KEYS);
  } catch {
    /* ignore */
  }
  try {
    migrateStore(window.sessionStorage, LOCAL_AND_SESSION_KEYS);
  } catch {
    /* ignore */
  }
}
