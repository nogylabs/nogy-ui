import { getRuntimeApiBase } from './runtime-api-base';
export type SavedFilterVisibility = 'PRIVATE' | 'SHARED' | 'ALL_USERS';

export type SavedFilterQueryV1 = {
  version: 1;
  q?: string;
  workspaceIds?: string[];
  typeKeys?: string[];
  statusKeys?: string[];
  statusCategories?: string[];
  assigneeIds?: string[];
  reporterIds?: string[];
  duePreset?: 'today' | 'overdue';
  openOnly?: boolean;
  /** NG-741 / NG-740 */
  priorityIds?: string[];
  labels?: string[];
  moreFields?: string[];
  fieldFilters?: Record<string, string[]>;
  /** NG-755 — Configure columns labels (also encoded as `cols` in canonicalUrl) */
  visibleColumns?: string[];
  sort?: { field?: string; direction?: 'asc' | 'desc' };
  pageSize?: number;
};

/** Append `cols` from columnsJson when canonical URL lacks them (legacy saved views). */
export function searchUrlWithSavedColumns(canonicalUrl: string, columnsJson?: unknown): string {
  try {
    const u = new URL(canonicalUrl, typeof window !== 'undefined' ? window.location.origin : 'http://local');
    if (u.searchParams.get('cols')?.trim()) return `${u.pathname}${u.search}`;
    const visible =
      columnsJson &&
      typeof columnsJson === 'object' &&
      Array.isArray((columnsJson as { visibleColumns?: unknown }).visibleColumns)
        ? ((columnsJson as { visibleColumns: unknown[] }).visibleColumns as unknown[])
            .map((c) => String(c).trim())
            .filter(Boolean)
        : [];
    if (!visible.length) return `${u.pathname}${u.search}`;
    u.searchParams.set('cols', visible.join('|'));
    return `${u.pathname}${u.search}`;
  } catch {
    return canonicalUrl;
  }
}

export type SavedFilterListItem = {
  id: string;
  ownerUserId: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  visibility: SavedFilterVisibility;
  canonicalUrl: string;
  queryJson: SavedFilterQueryV1;
  columnsJson?: unknown;
  selectedFields?: unknown;
  /** ISO — preferred for “recent created” ranking (NG-739 Ph8). */
  createdAt?: string;
  updatedAt: string;
  resultCount: number | null;
};

export type SavedFiltersListResponse = {
  owned: SavedFilterListItem[];
  sharedWithMe: SavedFilterListItem[];
  allUsers: SavedFilterListItem[];
};

type ApiError = Error & { status?: number };

function toError(message: string, status?: number): ApiError {
  const err = new Error(message) as ApiError;
  err.status = status;
  return err;
}

function getApiBase(): string {
  return getRuntimeApiBase();
}

export async function listSavedFilters(): Promise<SavedFiltersListResponse> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/saved-filters`);
  if (!res.ok) throw toError(`Failed to list saved filters (${res.status})`, res.status);
  return (await res.json()) as SavedFiltersListResponse;
}

export async function createSavedFilter(input: {
  name: string;
  description?: string | null;
  slug?: string | null;
  visibility?: SavedFilterVisibility;
  queryJson: SavedFilterQueryV1;
  columnsJson?: unknown;
  selectedFields?: unknown;
  sharedWithUserIds?: string[];
}): Promise<{ id: string; canonicalUrl: string; updatedAt: string }> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/saved-filters`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw toError(`Failed to create saved filter (${res.status})`, res.status);
  return (await res.json()) as { id: string; canonicalUrl: string; updatedAt: string };
}

export async function updateSavedFilter(
  id: string,
  patch: {
    name?: string;
    description?: string | null;
    slug?: string | null;
    visibility?: SavedFilterVisibility;
    queryJson?: SavedFilterQueryV1;
    columnsJson?: unknown;
    selectedFields?: unknown;
    sharedWithUserIds?: string[];
  },
): Promise<{ id: string; canonicalUrl: string; updatedAt: string }> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/saved-filters/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw toError(`Failed to update saved filter (${res.status})`, res.status);
  return (await res.json()) as { id: string; canonicalUrl: string; updatedAt: string };
}

export async function deleteSavedFilter(id: string): Promise<void> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/saved-filters/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) throw toError(`Failed to delete saved filter (${res.status})`, res.status);
}

export async function getSavedFilter(id: string): Promise<{
  id: string;
  ownerUserId: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  visibility: SavedFilterVisibility;
  queryJson: SavedFilterQueryV1;
  canonicalUrl: string;
  columnsJson?: unknown;
  selectedFields?: unknown;
  sharedWithUserIds: string[];
  createdAt: string;
  updatedAt: string;
}> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/saved-filters/${encodeURIComponent(id)}`);
  if (!res.ok) throw toError(`Failed to load saved filter (${res.status})`, res.status);
  return (await res.json()) as any;
}

