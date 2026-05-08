export type SearchUrlState = {
  q: string;
  sort: string;
  pageSize: string;
  cursor: string;
  workspaceIds: string;
  assigneeIds: string;
  reporterIds: string;
  typeKeys: string;
  statusKeys: string;
};

export const SEARCH_URL_DEFAULTS: SearchUrlState = {
  q: '',
  sort: 'updatedAt:desc',
  pageSize: '50',
  cursor: '',
  workspaceIds: '',
  assigneeIds: '',
  reporterIds: '',
  typeKeys: '',
  statusKeys: '',
};

export function readSearchUrlState(params: URLSearchParams): SearchUrlState {
  const get = (k: keyof SearchUrlState) => params.get(k) || '';

  return {
    q: get('q'),
    sort: params.get('sort') || SEARCH_URL_DEFAULTS.sort,
    pageSize: params.get('pageSize') || SEARCH_URL_DEFAULTS.pageSize,
    cursor: get('cursor'),
    workspaceIds: get('workspaceIds'),
    assigneeIds: get('assigneeIds'),
    reporterIds: get('reporterIds'),
    typeKeys: get('typeKeys'),
    statusKeys: get('statusKeys'),
  };
}

export function updateSearchUrlState(params: URLSearchParams, updates: Partial<Record<keyof SearchUrlState, string | null>>): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const [k, v] of Object.entries(updates) as Array<[keyof SearchUrlState, string | null]>) {
    if (v == null || v === '') next.delete(k);
    else next.set(k, v);
  }
  return next;
}

