import { useCallback, useEffect, useRef, useState } from 'react';

type FeedPage<T> = {
  items: T[];
  nextCursor: string | null;
  totalCount: number;
};

type FeedCache<T> = FeedPage<T> & {
  queryKey: string;
  scrollTop: number;
};

type Args<T extends { id: string }> = {
  feedKey: string;
  queryKey: string;
  fetchPage: (cursor: string | null, signal: AbortSignal) => Promise<FeedPage<T>>;
};

function storageKey(feedKey: string) {
  return `nogira.feed.${feedKey}`;
}

function readCache<T>(feedKey: string): FeedCache<T> | null {
  try {
    const raw = sessionStorage.getItem(storageKey(feedKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FeedCache<T>;
    if (!parsed || typeof parsed.queryKey !== 'string' || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function seenIds<T extends { id: string }>(items: T[]) {
  return new Set(items.map((item) => item.id));
}

function scrollParent(node: HTMLElement | null): HTMLElement | null {
  let el = node?.parentElement ?? null;
  while (el) {
    const overflow = getComputedStyle(el).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return el;
    el = el.parentElement;
  }
  return null;
}

/**
 * Shared cursor feed for mobile wiki and whiteboards.
 * Mirrors activity search append, reset, abort, and error recovery, and restores
 * the loaded pages plus scroll position when the user returns from a document.
 */
export function useCursorInfiniteFeed<T extends { id: string }>({ feedKey, queryKey, fetchPage }: Args<T>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const scrollTopRef = useRef(0);
  const queryKeyRef = useRef(queryKey);
  queryKeyRef.current = queryKey;

  const cached = readCache<T>(feedKey);
  const restored = cached?.queryKey === queryKey;
  const [items, setItems] = useState<T[]>(restored ? cached.items : []);
  const [nextCursor, setNextCursor] = useState<string | null>(restored ? cached.nextCursor : null);
  const [totalCount, setTotalCount] = useState<number | null>(restored ? cached.totalCount : null);
  const [loading, setLoading] = useState(!restored);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nextCursorRef = useRef(nextCursor);
  nextCursorRef.current = nextCursor;
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const persist = useCallback((page: FeedPage<T>, scrollTop: number) => {
    const payload: FeedCache<T> = { ...page, queryKey: queryKeyRef.current, scrollTop };
    try {
      sessionStorage.setItem(storageKey(feedKey), JSON.stringify(payload));
    } catch {
      /* ignore quota */
    }
  }, [feedKey]);

  const run = useCallback(async (cursor: string | null, append: boolean) => {
    if (append && inFlightRef.current) return;
    abortRef.current?.abort();
    inFlightRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);
    try {
      const page = await fetchPage(cursor, controller.signal);
      if (controller.signal.aborted) return;
      const incoming = page.items || [];
      const nextItems = append
        ? [...itemsRef.current, ...incoming.filter((item) => !seenIds(itemsRef.current).has(item.id))]
        : incoming;
      itemsRef.current = nextItems;
      setItems(nextItems);
      setNextCursor(page.nextCursor);
      setTotalCount(page.totalCount);
      persist(
        { items: nextItems, nextCursor: page.nextCursor, totalCount: page.totalCount },
        scrollTopRef.current,
      );
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      if ((e as { name?: string })?.name === 'AbortError') return;
      setError(e instanceof Error ? e.message : 'Failed to load results');
      if (!append) {
        setItems([]);
        setNextCursor(null);
      }
    } finally {
      if (abortRef.current === controller) {
        inFlightRef.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [fetchPage, persist]);

  useEffect(() => {
    const cachedPage = readCache<T>(feedKey);
    if (cachedPage?.queryKey === queryKey) {
      setItems(cachedPage.items);
      setNextCursor(cachedPage.nextCursor);
      setTotalCount(cachedPage.totalCount);
      setLoading(false);
      setError(null);
      scrollTopRef.current = cachedPage.scrollTop;
      const restore = () => {
        const scroller = scrollParent(rootRef.current);
        if (scroller) scroller.scrollTop = cachedPage.scrollTop;
      };
      const frame = window.requestAnimationFrame(restore);
      return () => window.cancelAnimationFrame(frame);
    }
    scrollTopRef.current = 0;
    setItems([]);
    setNextCursor(null);
    void run(null, false);
    return () => abortRef.current?.abort();
  }, [feedKey, queryKey, run]);

  useEffect(() => {
    const scroller = scrollParent(rootRef.current);
    if (!scroller) return;
    const onScroll = () => {
      scrollTopRef.current = scroller.scrollTop;
      persist(
        { items, nextCursor, totalCount: totalCount ?? 0 },
        scroller.scrollTop,
      );
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [items, nextCursor, persist, totalCount]);

  const loadMore = useCallback(() => {
    if (!nextCursorRef.current || inFlightRef.current) return;
    void run(nextCursorRef.current, true);
  }, [run]);

  useEffect(() => {
    const target = sentinelRef.current;
    if (!target || !nextCursor) return;
    const root = scrollParent(rootRef.current);
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMore();
    }, { root, rootMargin: '240px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [loadMore, nextCursor, items.length]);

  const refresh = useCallback(() => {
    scrollTopRef.current = 0;
    try {
      sessionStorage.removeItem(storageKey(feedKey));
    } catch {
      /* ignore */
    }
    void run(null, false);
  }, [feedKey, run]);

  return { rootRef, sentinelRef, items, nextCursor, totalCount, loading, loadingMore, error, refresh, loadMore };
}
