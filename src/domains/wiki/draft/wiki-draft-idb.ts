/** NG-774-P2 — IndexedDB recovery snapshots (session-scoped). */

import { buildWikiDraftIdbKey } from './wiki-draft-identities';

const DB_NAME = 'nogy-wiki-draft';
const LEGACY_DB_NAME = 'nogira-wiki-draft';
const SCHEMA_VERSION = 1;
const STORE = 'snapshots';

export type WikiDraftIdbSnapshot = {
  schemaVersion: number;
  workspaceId: string;
  pageId: string;
  userId: string;
  sessionId: string;
  contentMarkdown: string;
  localChangeSeq: number;
  draftVersion: number | null;
  fencingToken: number | null;
  basePublishedVersion: number | null;
  savedAt: string;
};

function canUseIdb(): boolean {
  return typeof indexedDB !== 'undefined';
}


let draftLegacyMigrated = false;

function openNamedDb(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, SCHEMA_VERSION);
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

async function migrateLegacyWikiDraftDb(): Promise<void> {
  if (draftLegacyMigrated || !canUseIdb()) return;
  draftLegacyMigrated = true;
  try {
    if (typeof indexedDB.databases === 'function') {
      const names = (await indexedDB.databases()).map((d) => d.name);
      if (!names.includes(LEGACY_DB_NAME)) return;
    }
    const legacy = await new Promise<IDBDatabase | null>((resolve) => {
      const req = indexedDB.open(LEGACY_DB_NAME);
      let created = false;
      req.onupgradeneeded = () => {
        created = true;
      };
      req.onsuccess = () => {
        const db = req.result;
        if (created) {
          db.close();
          indexedDB.deleteDatabase(LEGACY_DB_NAME);
          resolve(null);
          return;
        }
        resolve(db);
      };
      req.onerror = () => resolve(null);
    });
    if (!legacy) return;
    if (!legacy.objectStoreNames.contains(STORE)) {
      legacy.close();
      indexedDB.deleteDatabase(LEGACY_DB_NAME);
      return;
    }
    const rows: Array<{ cacheKey: string; snapshot: WikiDraftIdbSnapshot }> = await new Promise((resolve, reject) => {
      const tx = legacy.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve((req.result as Array<{ cacheKey: string; snapshot: WikiDraftIdbSnapshot }>) || []);
      req.onerror = () => reject(req.error);
    });
    legacy.close();
    if (rows.length) {
      const next = await openNamedDb(DB_NAME);
      await new Promise<void>((resolve, reject) => {
        const tx = next.transaction(STORE, 'readwrite');
        const store = tx.objectStore(STORE);
        for (const row of rows) {
          store.put(row);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      next.close();
    }
    indexedDB.deleteDatabase(LEGACY_DB_NAME);
  } catch {
    /* best-effort */
  }
}


async function openDb(): Promise<IDBDatabase> {
  await migrateLegacyWikiDraftDb();
  return openNamedDb(DB_NAME);
}

export async function putWikiDraftIdbSnapshot(
  snap: Omit<WikiDraftIdbSnapshot, 'schemaVersion' | 'savedAt'> & { savedAt?: string }
): Promise<void> {
  if (!canUseIdb()) return;
  const cacheKey = buildWikiDraftIdbKey(snap);
  const row: WikiDraftIdbSnapshot = {
    ...snap,
    schemaVersion: SCHEMA_VERSION,
    savedAt: snap.savedAt ?? new Date().toISOString(),
  };
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ cacheKey, snapshot: row });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* recovery is best-effort */
  }
}

export async function getWikiDraftIdbSnapshot(parts: {
  workspaceId: string;
  pageId: string;
  userId: string;
  sessionId: string;
}): Promise<WikiDraftIdbSnapshot | null> {
  if (!canUseIdb()) return null;
  const cacheKey = buildWikiDraftIdbKey(parts);
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(cacheKey);
      req.onsuccess = () => {
        const row = req.result as { snapshot?: WikiDraftIdbSnapshot } | undefined;
        if (!row?.snapshot || row.snapshot.schemaVersion !== SCHEMA_VERSION) {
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

export async function deleteWikiDraftIdbSnapshot(parts: {
  workspaceId: string;
  pageId: string;
  userId: string;
  sessionId: string;
}): Promise<void> {
  if (!canUseIdb()) return;
  const cacheKey = buildWikiDraftIdbKey(parts);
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

/** Clear all snapshots for a user (logout / account switch). */
export async function clearWikiDraftIdbForUser(userId: string): Promise<void> {
  if (!canUseIdb()) return;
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
        if (key.includes(`/${userId}/`)) cursor.delete();
        cursor.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  }
}
