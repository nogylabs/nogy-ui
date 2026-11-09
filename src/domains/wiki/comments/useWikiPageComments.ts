import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createWikiPageComment,
  deleteWikiPageComment,
  listWikiPageComments,
  updateWikiPageComment,
  type WikiPageComment,
} from './wiki-page-comments-api';

const INITIAL_LIMIT = 5;
const NEXT_PAGE_LIMIT = 10;

export type UseWikiPageCommentsOptions = {
  /** When false, skip auto-fetch (NG-748). Default true when pageId set. */
  enabled?: boolean;
};

export function useWikiPageComments(pageId?: string, options?: UseWikiPageCommentsOptions) {
  const enabled = options?.enabled !== false && Boolean(pageId);
  const [comments, setComments] = useState<WikiPageComment[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFirstPage = useCallback(async () => {
    if (!pageId || !enabled) {
      if (!pageId) {
        setComments([]);
        setNextCursor(null);
        setTotalCount(0);
      }
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const page = await listWikiPageComments({
        pageId,
        limit: INITIAL_LIMIT,
      });
      setComments(Array.isArray(page.items) ? page.items : []);
      setNextCursor(page.nextCursor || null);
      setTotalCount(typeof page.totalCount === 'number' ? page.totalCount : 0);
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch comments');
    } finally {
      setLoading(false);
    }
  }, [pageId, enabled]);

  const loadMore = useCallback(async () => {
    if (!pageId || !nextCursor) return;
    try {
      setLoading(true);
      setError(null);
      const page = await listWikiPageComments({
        pageId,
        limit: NEXT_PAGE_LIMIT,
        cursor: nextCursor,
      });
      setComments((prev) => [...prev, ...(Array.isArray(page.items) ? page.items : [])]);
      setNextCursor(page.nextCursor || null);
      if (typeof page.totalCount === 'number') {
        setTotalCount(page.totalCount);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load more comments');
    } finally {
      setLoading(false);
    }
  }, [pageId, nextCursor]);

  const refresh = useCallback(async () => {
    await loadFirstPage();
  }, [loadFirstPage]);

  const create = useCallback(
    async (body: string) => {
      if (!pageId) return;
      try {
        setMutating(true);
        setError(null);
        await createWikiPageComment({ pageId, body });
        await loadFirstPage();
      } catch (err: any) {
        setError(err?.message || 'Failed to create comment');
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [pageId, loadFirstPage],
  );

  const update = useCallback(
    async (id: string, body: string) => {
      try {
        setMutating(true);
        setError(null);
        await updateWikiPageComment({ id, body });
        await loadFirstPage();
      } catch (err: any) {
        setError(err?.message || 'Failed to update comment');
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [loadFirstPage],
  );

  const remove = useCallback(
    async (id: string) => {
      try {
        setMutating(true);
        setError(null);
        await deleteWikiPageComment(id);
        await loadFirstPage();
      } catch (err: any) {
        setError(err?.message || 'Failed to delete comment');
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [loadFirstPage],
  );

  useEffect(() => {
    if (!enabled) return;
    void loadFirstPage();
  }, [loadFirstPage, enabled]);

  return useMemo(
    () => ({
      comments,
      totalCount,
      loading,
      mutating,
      error,
      hasMore: Boolean(nextCursor),
      loadMore,
      refresh,
      createComment: create,
      updateComment: update,
      deleteComment: remove,
    }),
    [comments, totalCount, loading, mutating, error, nextCursor, loadMore, refresh, create, update, remove],
  );
}
