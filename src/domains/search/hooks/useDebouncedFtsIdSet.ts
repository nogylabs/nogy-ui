import { useRef } from 'react';
import { getToken } from '../../../shared/lib/auth';
import { useDebouncedSearch, MIN_SEARCH_QUERY_LEN } from './useDebouncedSearch';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

const apiBase = () => getRuntimeApiBase();

function csv(values: string[]) {
  return values.filter(Boolean).join(',');
}

export async function fetchActivitySearchMatchIds(
  workspaceId: string,
  q: string,
  signal: AbortSignal,
  filters?: {
    assigneeIds?: string[];
    reporterIds?: string[];
    typeKeys?: string[];
    statusKeys?: string[];
  },
): Promise<string[]> {
  const params = new URLSearchParams();
  params.set('q', q);
  if (filters?.assigneeIds?.length) params.set('assigneeIds', csv(filters.assigneeIds));
  if (filters?.reporterIds?.length) params.set('reporterIds', csv(filters.reporterIds));
  if (filters?.typeKeys?.length) params.set('typeKeys', csv(filters.typeKeys));
  if (filters?.statusKeys?.length) params.set('statusKeys', csv(filters.statusKeys));

  const token = getToken();
  const response = await fetch(
    `${apiBase()}/api/workspaces/${workspaceId}/activities/search-match-ids?${params.toString()}`,
    {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal,
    },
  );

  if (!response.ok) {
    throw new Error('Failed to fetch search match ids');
  }

  const body = (await response.json()) as { ids?: string[] };
  return Array.isArray(body.ids) ? body.ids : [];
}

type FtsIdSetArgs = {
  workspaceId: string | undefined;
  q: string;
  assigneeIds?: string[];
  reporterIds?: string[];
  typeKeys?: string[];
  statusKeys?: string[];
};

function useStableFetchFn(args: FtsIdSetArgs) {
  const ref = useRef(args);
  ref.current = args;
  return useRef(async (query: string, signal: AbortSignal) => {
    const current = ref.current;
    if (!current.workspaceId) return [];
    return fetchActivitySearchMatchIds(current.workspaceId, query, signal, {
      assigneeIds: current.assigneeIds,
      reporterIds: current.reporterIds,
      typeKeys: current.typeKeys,
      statusKeys: current.statusKeys,
    });
  }).current;
}

/** NG-605-P2: debounced FTS id-set for Kanban / Scrum sprint toolbar search. */
export function useDebouncedFtsIdSet(args: FtsIdSetArgs) {
  const trimmed = args.q.trim();
  const enabled = Boolean(args.workspaceId) && trimmed.length >= MIN_SEARCH_QUERY_LEN;
  const fetchFn = useStableFetchFn(args);

  const { loading, error, data } = useDebouncedSearch<string[]>(
    args.q,
    enabled,
    [],
    fetchFn,
    [
      args.workspaceId,
      csv(args.assigneeIds ?? []),
      csv(args.reporterIds ?? []),
      csv(args.typeKeys ?? []),
      csv(args.statusKeys ?? []),
    ],
  );

  const idSet = trimmed.length >= MIN_SEARCH_QUERY_LEN ? new Set(data) : null;

  return { loading, error, idSet };
}
