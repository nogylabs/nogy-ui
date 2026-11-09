import { useCallback, useEffect, useMemo, useState } from 'react';
import { listWikiPageHistory, type WikiPageHistoryItem } from '../history/wiki-page-history-api';

const INITIAL_LIMIT = 10;
const NEXT_PAGE_LIMIT = 50;

export type UseWikiPageHistoryOptions = {
  /** When false, skip auto-fetch (NG-748). Default true when pageId set. */
  enabled?: boolean;
};

export function useWikiPageHistory(pageId?: string, options?: UseWikiPageHistoryOptions) {
  const enabled = options?.enabled !== false && Boolean(pageId);
  const [items, setItems] = useState<WikiPageHistoryItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFirstPage = useCallback(async () => {
    if (!pageId || !enabled) {
      if (!pageId) {
        setItems([]);
        setNextCursor(null);
      }
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const page = await listWikiPageHistory({
        pageId,
        limit: INITIAL_LIMIT,
      });
      setItems(Array.isArray(page.items) ? page.items : []);
      setNextCursor(page.nextCursor || null);
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch history');
    } finally {
      setLoading(false);
    }
  }, [pageId, enabled]);

  const loadMore = useCallback(async () => {
    if (!pageId || !nextCursor) return;
    try {
      setLoading(true);
      setError(null);
      const page = await listWikiPageHistory({
        pageId,
        limit: NEXT_PAGE_LIMIT,
        cursor: nextCursor,
      });
      setItems((prev) => [...prev, ...(Array.isArray(page.items) ? page.items : [])]);
      setNextCursor(page.nextCursor || null);
    } catch (err: any) {
      setError(err?.message || 'Failed to load more history');
    } finally {
      setLoading(false);
    }
  }, [pageId, nextCursor]);

  useEffect(() => {
    if (!enabled) return;
    void loadFirstPage();
  }, [loadFirstPage, enabled]);

  return useMemo(
    () => ({
      items,
      loading,
      error,
      hasMore: Boolean(nextCursor),
      loadMore,
      refresh: loadFirstPage,
    }),
    [items, loading, error, nextCursor, loadMore, loadFirstPage],
  );
}
