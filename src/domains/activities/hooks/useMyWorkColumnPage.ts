import { useCallback, useEffect, useRef, useState } from 'react';
import type { MyWorkColumnCard, MyWorkColumnKey } from '../lib/myWorkColumns';

export type MyWorkColumnFetchFilters = {
  workspaceId?: string | null;
  duePreset?: 'today' | 'overdue' | null;
  blockedOnly?: boolean;
  priorityKeys?: string[];
};

type ColumnPageResponse = {
  columnKey: MyWorkColumnKey;
  items: MyWorkColumnCard[];
  nextCursor: string | null;
  hasMore: boolean;
};

function apiBase() {
  return (window as any)._env_?.REACT_APP_API_BASE_URL as string;
}

export function useMyWorkColumnPage(columnKey: MyWorkColumnKey, filters: MyWorkColumnFetchFilters, enabled = true) {
  const [items, setItems] = useState<MyWorkColumnCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const cursorRef = useRef<string | null>(null);
  const filtersKey = JSON.stringify(filters);

  const buildUrl = useCallback(
    (cursor: string | null) => {
      const params = new URLSearchParams();
      if (cursor) params.set('cursor', cursor);
      if (filters.workspaceId) params.set('workspaceId', filters.workspaceId);
      if (filters.duePreset) params.set('duePreset', filters.duePreset);
      if (filters.blockedOnly) params.set('blockedOnly', 'true');
      if (filters.priorityKeys?.length) params.set('priorityKeys', filters.priorityKeys.join(','));
      const qs = params.toString();
      return `${apiBase()}/api/my-work/columns/${columnKey}${qs ? `?${qs}` : ''}`;
    },
    [columnKey, filters],
  );

  const load = useCallback(
    async (mode: 'reset' | 'more') => {
      if (!enabled) return;
      if (mode === 'reset') {
        setLoading(true);
        setError(null);
        cursorRef.current = null;
      } else {
        setLoadingMore(true);
      }
      try {
        const cursor = mode === 'more' ? cursorRef.current : null;
        const res = await fetch(buildUrl(cursor), { credentials: 'include' });
        if (!res.ok) {
          throw new Error(`Failed to load column (${res.status})`);
        }
        const data = (await res.json()) as ColumnPageResponse;
        const pageItems = Array.isArray(data.items) ? data.items : [];
        setItems((prev) => (mode === 'more' ? [...prev, ...pageItems] : pageItems));
        cursorRef.current = data.nextCursor ?? null;
        setHasMore(Boolean(data.hasMore && data.nextCursor));
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Failed to load column';
        setError(message);
        if (mode === 'reset') setItems([]);
      } finally {
        if (mode === 'reset') setLoading(false);
        else setLoadingMore(false);
      }
    },
    [buildUrl, enabled],
  );

  useEffect(() => {
    void load('reset');
  }, [columnKey, filtersKey, enabled, load]);

  const refresh = useCallback(() => load('reset'), [load]);
  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore) return;
    void load('more');
  }, [hasMore, load, loadingMore]);

  const patchItems = useCallback((updater: (prev: MyWorkColumnCard[]) => MyWorkColumnCard[]) => {
    setItems((prev) => updater(prev));
  }, []);

  return {
    items,
    loading,
    loadingMore,
    error,
    hasMore,
    refresh,
    loadMore,
    patchItems,
  };
}
