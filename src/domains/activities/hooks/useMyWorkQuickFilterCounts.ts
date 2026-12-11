import { useCallback, useEffect, useState } from 'react';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

export type MyWorkQuickFilterCounts = {
  dueToday: number;
  overdue: number;
  blocked: number;
  waitingOnMe: number;
};

const EMPTY_COUNTS: MyWorkQuickFilterCounts = {
  dueToday: 0,
  overdue: 0,
  blocked: 0,
  waitingOnMe: 0,
};

export function useMyWorkQuickFilterCounts() {
  const [counts, setCounts] = useState<MyWorkQuickFilterCounts>(EMPTY_COUNTS);
  const [loading, setLoading] = useState(true);

  const fetchCounts = useCallback(async () => {
    const baseApi = getRuntimeApiBase();
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${baseApi}/api/my-work/quick-filter-counts`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error(`Failed to load quick filter counts (${res.status})`);
      const data = (await res.json()) as MyWorkQuickFilterCounts;
      setCounts({
        dueToday: data.dueToday ?? 0,
        overdue: data.overdue ?? 0,
        blocked: data.blocked ?? 0,
        waitingOnMe: data.waitingOnMe ?? 0,
      });
    } catch (err) {
      console.error('My Work quick filter counts:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCounts();
  }, [fetchCounts]);

  return { counts, loading, refetch: fetchCounts };
}
