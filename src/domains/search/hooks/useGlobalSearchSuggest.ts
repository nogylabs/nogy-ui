import { fetchGlobalSearch, type GlobalSearchResponse } from '../api/global-search-api';
import { useDebouncedSearch } from './useDebouncedSearch';

const emptyResult: GlobalSearchResponse = { activities: [], wikiPages: [] };

export function useGlobalSearchSuggest(q: string, enabled: boolean) {
  return useDebouncedSearch(
    q,
    enabled,
    emptyResult,
    (trimmed, signal) => fetchGlobalSearch(trimmed, signal),
    [],
  );
}
