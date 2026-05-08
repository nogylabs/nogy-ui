import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { readSearchUrlState, updateSearchUrlState, type SearchUrlState } from './searchUrlState';

export function useSearchUrlState() {
  const [searchParams, setSearchParams] = useSearchParams();

  const state = useMemo(() => readSearchUrlState(searchParams), [searchParams]);

  const update = useCallback(
    (updates: Partial<Record<keyof SearchUrlState, string | null>>) => {
      setSearchParams((prev) => updateSearchUrlState(prev, updates));
    },
    [setSearchParams],
  );

  return { state, update, raw: searchParams };
}

