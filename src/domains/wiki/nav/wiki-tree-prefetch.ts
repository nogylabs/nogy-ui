type PrefetchRunner = (parentId: string) => Promise<void>;

const DEFAULT_CONCURRENCY = 2;

/**
 * Bounded intent prefetch for child lists only (NG-773-P4).
 * Navigation should call cancelAll() so clicks starve prefetch.
 */
export function createWikiTreePrefetch(options?: { concurrency?: number }) {
  const concurrency = options?.concurrency ?? DEFAULT_CONCURRENCY;
  const pending = new Set<string>();
  const queue: string[] = [];
  let active = 0;
  let cancelled = false;
  let runner: PrefetchRunner | null = null;

  const pump = () => {
    if (cancelled || !runner) return;
    while (active < concurrency && queue.length > 0) {
      const parentId = queue.shift()!;
      active += 1;
      void runner(parentId)
        .catch(() => undefined)
        .finally(() => {
          active = Math.max(0, active - 1);
          pending.delete(parentId);
          pump();
        });
    }
  };

  return {
    setRunner(next: PrefetchRunner) {
      runner = next;
    },
    schedulePrefetch(parentId: string) {
      if (cancelled || !parentId || pending.has(parentId)) return;
      pending.add(parentId);
      queue.push(parentId);
      pump();
    },
    cancelAll() {
      queue.length = 0;
      pending.clear();
    },
    reset() {
      cancelled = false;
      queue.length = 0;
      pending.clear();
      active = 0;
    },
    dispose() {
      cancelled = true;
      queue.length = 0;
      pending.clear();
    },
    get pendingCount() {
      return pending.size + active;
    },
  };
}

export type WikiTreePrefetch = ReturnType<typeof createWikiTreePrefetch>;
