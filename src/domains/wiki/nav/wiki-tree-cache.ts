import {
  WIKI_TREE_CACHE_CHANNEL,
  WIKI_TREE_CACHE_MAX_BRANCHES,
  WIKI_TREE_CACHE_SCHEMA,
  buildWikiTreeCacheKey,
  type WikiTreeBranchRecord,
  type WikiTreeCacheKeyParts,
  type WikiTreeCacheMessage,
  type WikiTreeSnapshot,
} from './wiki-tree-cache-types';

const DB_NAME = 'nogy-wiki-tree';
const LEGACY_DB_NAME = 'nogira-wiki-tree';
const STORE = 'snapshots';

function canUseIdb(): boolean {
  return typeof indexedDB !== 'undefined';
}

let legacyTreeDbDeleted = false;
function deleteLegacyWikiTreeDb(): void {
  if (legacyTreeDbDeleted || !canUseIdb()) return;
  legacyTreeDbDeleted = true;
  try {
    indexedDB.deleteDatabase(LEGACY_DB_NAME);
  } catch {
    /* ignore */
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, WIKI_TREE_CACHE_SCHEMA);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'cacheKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

function boundBranches(branches: WikiTreeBranchRecord[]): WikiTreeBranchRecord[] {
  if (branches.length <= WIKI_TREE_CACHE_MAX_BRANCHES) return branches;
  return [...branches]
    .sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt))
    .slice(0, WIKI_TREE_CACHE_MAX_BRANCHES);
}

export function wikiTreeCacheKey(parts: WikiTreeCacheKeyParts): string {
  return buildWikiTreeCacheKey(parts);
}

export async function getWikiTreeSnapshot(cacheKey: string): Promise<WikiTreeSnapshot | null> {
  if (!canUseIdb()) return null;
  deleteLegacyWikiTreeDb();
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(cacheKey);
      req.onsuccess = () => {
        const row = req.result as { cacheKey: string; snapshot: WikiTreeSnapshot } | undefined;
        if (!row?.snapshot || row.snapshot.meta.schemaVersion !== WIKI_TREE_CACHE_SCHEMA) {
          resolve(null);
          return;
        }
        resolve(row.snapshot);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function putWikiTreeSnapshot(
  cacheKey: string,
  snapshot: WikiTreeSnapshot
): Promise<void> {
  if (!canUseIdb()) return;
  deleteLegacyWikiTreeDb();
  try {
    const db = await openDb();
    const next: WikiTreeSnapshot = {
      meta: { ...snapshot.meta, schemaVersion: WIKI_TREE_CACHE_SCHEMA },
      branches: boundBranches(snapshot.branches),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ cacheKey, snapshot: next });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    notifySnapshotUpdated(cacheKey, next.meta.updatedAt);
  } catch {
    /* quota / private mode — memory-only fallback */
  }
}

export async function purgeWikiTreeCacheForUser(userId: string): Promise<void> {
  if (!canUseIdb() || !userId) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        const key = String(cursor.key);
        if (key.includes(`|${userId}|`)) cursor.delete();
        cursor.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  }
}

export async function purgeWikiTreeCacheKey(cacheKey: string): Promise<void> {
  if (!canUseIdb()) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(cacheKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  }
}

function notifySnapshotUpdated(cacheKey: string, updatedAt: string) {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(WIKI_TREE_CACHE_CHANNEL);
    const message: WikiTreeCacheMessage = { type: 'snapshot-updated', cacheKey, updatedAt };
    channel.postMessage(message);
    channel.close();
  } catch {
    /* ignore */
  }
}

export function subscribeWikiTreeCache(
  cacheKey: string,
  onUpdate: (message: WikiTreeCacheMessage) => void
): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined;
  try {
    const channel = new BroadcastChannel(WIKI_TREE_CACHE_CHANNEL);
    channel.onmessage = (event) => {
      const data = event.data as WikiTreeCacheMessage | undefined;
      if (data?.type === 'snapshot-updated' && data.cacheKey === cacheKey) onUpdate(data);
    };
    return () => channel.close();
  } catch {
    return () => undefined;
  }
}
