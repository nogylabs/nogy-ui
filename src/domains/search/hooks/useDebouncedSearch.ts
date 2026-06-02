import { useEffect, useRef, useState } from 'react';

export const SEARCH_DEBOUNCE_MS = 300;
export const MIN_SEARCH_QUERY_LEN = 2;

type UseDebouncedSearchResult<T> = {
  loading: boolean;
  error: string | null;
  data: T;
};

/**
 * NG-605-P2: shared debounced search with AbortController (latest request wins).
 *
 * NGB-048: `emptyData` and `fetchFn` are read from refs — never put unstable
 * inline `[]` or inline arrows in the effect dependency array.
 */
export function useDebouncedSearch<T>(
  q: string,
  enabled: boolean,
  emptyData: T,
  fetchFn: (trimmedQ: string, signal: AbortSignal) => Promise<T>,
  deps: unknown[] = [],
): UseDebouncedSearchResult<T> {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<T>(emptyData);
  const abortRef = useRef<AbortController | null>(null);
  const emptyDataRef = useRef(emptyData);
  const fetchFnRef = useRef(fetchFn);
  emptyDataRef.current = emptyData;
  fetchFnRef.current = fetchFn;

  useEffect(() => {
    const trimmed = q.trim();
    const resetData = emptyDataRef.current;

    if (!enabled || trimmed.length < MIN_SEARCH_QUERY_LEN) {
      abortRef.current?.abort();
      abortRef.current = null;
      setLoading(false);
      setError(null);
      setData((prev) => {
        if (Object.is(prev, resetData)) return prev;
        if (
          Array.isArray(prev) &&
          Array.isArray(resetData) &&
          prev.length === 0 &&
          resetData.length === 0
        ) {
          return prev;
        }
        return resetData;
      });
      return;
    }

    setLoading(true);
    setError(null);

    const timer = setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      void fetchFnRef
        .current(trimmed, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          setData(result);
          setLoading(false);
        })
        .catch((e: unknown) => {
          if (controller.signal.aborted) return;
          setError(e instanceof Error ? e.message : 'Search failed');
          setData(resetData);
          setLoading(false);
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchFn/emptyData via refs (NGB-048)
  }, [q, enabled, ...deps]);

  return { loading, error, data };
}
