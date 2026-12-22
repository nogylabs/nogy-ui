import { useCallback, useEffect, useState } from 'react';

const RECENT_QUERIES_KEY = 'nogy.globalSearch.recentQueries';
const RECENT_ITEMS_KEY = 'nogy.globalSearch.recentItems';
const MAX_RECENT_QUERIES = 5;
const MAX_RECENT_ITEMS = 10;

export type GlobalSearchRecentItem =
  | {
      kind: 'activity';
      id: string;
      key: string;
      summary: string;
      workspaceId: string;
      workspaceName: string;
      activityTypeIcon: string | null;
      activityTypeColor: string | null;
      canonicalPath?: string;
      openedAt: number;
    }
  | {
      kind: 'wiki';
      id: string;
      pageId: string;
      title: string;
      workspaceId: string;
      workspaceName: string;
      canonicalPath?: string;
      openedAt: number;
    };

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota */
  }
}

export function readGlobalSearchRecentItems(): GlobalSearchRecentItem[] {
  return readJson<GlobalSearchRecentItem[]>(RECENT_ITEMS_KEY, []);
}

export function useGlobalSearchRecent() {
  const [recentQueries, setRecentQueries] = useState<string[]>(() =>
    readJson<string[]>(RECENT_QUERIES_KEY, []),
  );
  const [recentItems, setRecentItems] = useState<GlobalSearchRecentItem[]>(() =>
    readJson<GlobalSearchRecentItem[]>(RECENT_ITEMS_KEY, []),
  );

  const persistQueries = useCallback((next: string[]) => {
    setRecentQueries(next);
    writeJson(RECENT_QUERIES_KEY, next);
  }, []);

  const persistItems = useCallback((next: GlobalSearchRecentItem[]) => {
    setRecentItems(next);
    writeJson(RECENT_ITEMS_KEY, next);
  }, []);

  const pushRecentQuery = useCallback(
    (q: string) => {
      const trimmed = q.trim();
      if (trimmed.length < 2) return;
      const next = [trimmed, ...recentQueries.filter((x) => x.toLowerCase() !== trimmed.toLowerCase())].slice(
        0,
        MAX_RECENT_QUERIES,
      );
      persistQueries(next);
    },
    [recentQueries, persistQueries],
  );

  const pushRecentItem = useCallback(
    (item: GlobalSearchRecentItem) => {
      const idKey = item.kind === 'activity' ? item.id : item.pageId;
      const next = [
        { ...item, openedAt: Date.now() },
        ...recentItems.filter((x) => (x.kind === 'activity' ? x.id : x.pageId) !== idKey),
      ].slice(0, MAX_RECENT_ITEMS);
      persistItems(next);
    },
    [recentItems, persistItems],
  );

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === RECENT_QUERIES_KEY) setRecentQueries(readJson<string[]>(RECENT_QUERIES_KEY, []));
      if (e.key === RECENT_ITEMS_KEY) setRecentItems(readJson<GlobalSearchRecentItem[]>(RECENT_ITEMS_KEY, []));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return { recentQueries, recentItems, pushRecentQuery, pushRecentItem };
}

export function formatRecentRelative(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
