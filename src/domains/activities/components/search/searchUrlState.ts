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
  statusCategories: string;
  duePreset: string;
  openOnly: string;
  /** CSV of extra filter field tokens visible in the bar (NG-740). */
  moreFields: string;
  /** CSV of PriorityOption ids. */
  priorityIds: string;
  /** Pipe-separated label strings. */
  labels: string;
  /** Custom field filters: fieldId:v1|v2;fieldId2:v3 */
  ff: string;
  /** NG-755 — pipe-separated Configure columns labels (spaces allowed in tokens). */
  cols: string;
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
  statusCategories: '',
  duePreset: '',
  openOnly: '',
  moreFields: '',
  priorityIds: '',
  labels: '',
  ff: '',
  cols: '',
};

function splitCsvTokens(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Merge singular `assignee` / `reporter` with CSV lists (NG-099 Ph2b Q2.3 A). */
export function readSearchUrlState(params: URLSearchParams): SearchUrlState {
  const get = (k: keyof SearchUrlState) => params.get(k) || '';

  let assigneeParts = splitCsvTokens(get('assigneeIds'));
  let reporterParts = splitCsvTokens(get('reporterIds'));
  const assigneeSingular = (params.get('assignee') || '').trim();
  const reporterSingular = (params.get('reporter') || '').trim();
  if (assigneeSingular && !assigneeParts.includes(assigneeSingular)) {
    assigneeParts = [...assigneeParts, assigneeSingular];
  }
  if (reporterSingular && !reporterParts.includes(reporterSingular)) {
    reporterParts = [...reporterParts, reporterSingular];
  }

  const qRaw = get('q');
  const sortRaw = params.get('sort');
  const sort =
    sortRaw ||
    (qRaw.trim().length >= 2 ? 'relevance:desc' : SEARCH_URL_DEFAULTS.sort);

  return {
    q: qRaw,
    sort,
    pageSize: params.get('pageSize') || SEARCH_URL_DEFAULTS.pageSize,
    cursor: get('cursor'),
    workspaceIds: get('workspaceIds'),
    assigneeIds: assigneeParts.join(','),
    reporterIds: reporterParts.join(','),
    typeKeys: get('typeKeys'),
    statusKeys: get('statusKeys'),
    statusCategories: get('statusCategories'),
    duePreset: get('duePreset'),
    openOnly: get('openOnly'),
    moreFields: get('moreFields'),
    priorityIds: get('priorityIds'),
    labels: get('labels'),
    ff: get('ff'),
    cols: get('cols'),
  };
}

export function updateSearchUrlState(params: URLSearchParams, updates: Partial<Record<keyof SearchUrlState, string | null>>): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const [k, v] of Object.entries(updates) as Array<[keyof SearchUrlState, string | null]>) {
    if (v == null || v === '') next.delete(k);
    else next.set(k, v);
  }
  if ('assigneeIds' in updates || 'reporterIds' in updates) {
    next.delete('assignee');
    next.delete('reporter');
  }
  return next;
}
