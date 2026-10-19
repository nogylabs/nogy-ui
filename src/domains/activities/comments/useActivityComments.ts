import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createActivityComment,
  deleteActivityComment,
  listActivityComments,
  updateActivityComment,
  type ActivityComment,
} from './activity-comments-api';

const INITIAL_LIMIT = 5;
const NEXT_PAGE_LIMIT = 10;

export function useActivityComments(activityId?: string) {
  const [comments, setComments] = useState<ActivityComment[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFirstPage = useCallback(async () => {
    if (!activityId) {
      setComments([]);
      setNextCursor(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const page = await listActivityComments({
        activityId,
        limit: INITIAL_LIMIT,
      });
      setComments(Array.isArray(page.items) ? page.items : []);
      setNextCursor(page.nextCursor || null);
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch comments');
    } finally {
      setLoading(false);
    }
  }, [activityId]);

  const loadMore = useCallback(async () => {
    if (!activityId || !nextCursor) return;
    try {
      setLoading(true);
      setError(null);
      const page = await listActivityComments({
        activityId,
        limit: NEXT_PAGE_LIMIT,
        cursor: nextCursor,
      });
      setComments((prev) => [...prev, ...(Array.isArray(page.items) ? page.items : [])]);
      setNextCursor(page.nextCursor || null);
    } catch (err: any) {
      setError(err?.message || 'Failed to load more comments');
    } finally {
      setLoading(false);
    }
  }, [activityId, nextCursor]);

  const refresh = useCallback(async () => {
    await loadFirstPage();
  }, [loadFirstPage]);

  const create = useCallback(
    async (body: string) => {
      if (!activityId) return;
      try {
        setMutating(true);
        setError(null);
        const created = await createActivityComment({ activityId, body });
        await loadFirstPage();
        return created;
      } catch (err: any) {
        setError(err?.message || 'Failed to create comment');
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [activityId, loadFirstPage],
  );

  const update = useCallback(
    async (id: string, body: string) => {
      try {
        setMutating(true);
        setError(null);
        await updateActivityComment({ id, body });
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
        await deleteActivityComment(id);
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
    loadFirstPage();
  }, [loadFirstPage]);

  return useMemo(
    () => ({
      comments,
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
    [comments, loading, mutating, error, nextCursor, loadMore, refresh, create, update, remove],
  );
}
