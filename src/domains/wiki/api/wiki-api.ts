import { getToken } from '../../../shared/lib/auth';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

const base = () => getRuntimeApiBase();

function authHeaders(): HeadersInit {
  const token = getToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function headers(): HeadersInit {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export type WikiTreeNode = {
  canonicalPath?: string;
  id: string;
  title: string;
  slug: string;
  sortOrder: number;
  versionNumber: number;
  updatedAt: string;
  /** Server-confirmed expandability (lazy nav). Falls back to children.length when absent. */
  hasChildren?: boolean;
  /** True once a branch page has been fetched for this node. */
  childrenLoaded?: boolean;
  /** More siblings under this node's parent window (pagination). */
  nextCursor?: string | null;
  childrenState?: 'notLoaded' | 'loading' | 'loaded' | 'error';
  children: WikiTreeNode[];
};

export type WikiNavBranchItem = {
  canonicalPath?: string;
  id: string;
  parentId: string | null;
  title: string;
  slug: string;
  hasChildren: boolean;
  sortOrder: number;
  versionNumber: number;
  updatedAt: string;
};

export type WikiNavBranchResponse = {
  items: WikiNavBranchItem[];
  nextCursor: string | null;
  prevCursor: string | null;
};

export type WikiNavAncestorItem = {
  canonicalPath?: string;
  id: string;
  parentId: string | null;
  title: string;
  slug: string;
  sortOrder: number;
};

export type WikiPage = {
  canonicalPath?: string;
  id: string;
  wikiSpaceId: string;
  workspaceId: string;
  parentPageId: string | null;
  title: string;
  slug: string;
  contentMarkdown: string;
  versionNumber: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; email: string; fullName: string | null };
  updatedBy: { id: string; email: string; fullName: string | null };
  archivedAt?: string | null;
};

export type WikiRestrictedAccess = {
  restricted: true;
  archived: true;
  key: string;
  title: string;
  workspaceId: string;
  archivedAt?: string;
  archivedBy?: string | null;
};

export type WikiPageFetchResult = WikiPage | WikiRestrictedAccess;

export function isWikiRestrictedAccess(value: WikiPageFetchResult): value is WikiRestrictedAccess {
  return Boolean((value as WikiRestrictedAccess).restricted && (value as WikiRestrictedAccess).archived);
}

/** Legacy full-tree fetch (compatibility). Prefer fetchWikiBranch for navigation. */
export async function fetchWikiTree(workspaceId: string): Promise<WikiTreeNode[]> {
  const res = await fetch(`${base()}/api/wiki/tree/${workspaceId}`, {
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load wiki tree');
  const data = await res.json();
  return data.tree ?? [];
}

export async function fetchWikiBranch(
  workspaceId: string,
  options: {
    parentId: string;
    limit?: number;
    cursor?: string | null;
    aroundPageId?: string | null;
    signal?: AbortSignal;
  }
): Promise<WikiNavBranchResponse> {
  const params = new URLSearchParams();
  params.set('parentId', options.parentId);
  if (options.limit != null) params.set('limit', String(options.limit));
  if (options.cursor) params.set('cursor', options.cursor);
  if (options.aroundPageId) params.set('aroundPageId', options.aroundPageId);
  const res = await fetch(`${base()}/api/wiki/tree/${workspaceId}?${params.toString()}`, {
    headers: headers(),
    credentials: 'include',
    signal: options.signal,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load wiki branch');
  const data = await res.json();
  return {
    items: Array.isArray(data.items) ? data.items : [],
    nextCursor: data.nextCursor ?? null,
    prevCursor: data.prevCursor ?? null,
  };
}

export async function fetchWikiPageAncestors(
  pageId: string,
  signal?: AbortSignal
): Promise<WikiNavAncestorItem[]> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/ancestors`, {
    headers: headers(),
    credentials: 'include',
    signal,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load ancestors');
  const data = await res.json();
  return Array.isArray(data.items) ? data.items : [];
}

export function branchItemToTreeNode(item: WikiNavBranchItem): WikiTreeNode {
  return {
    id: item.id,
    canonicalPath: item.canonicalPath,
    title: item.title,
    slug: item.slug,
    sortOrder: item.sortOrder,
    versionNumber: item.versionNumber,
    updatedAt: item.updatedAt,
    hasChildren: item.hasChildren,
    childrenLoaded: false,
    childrenState: item.hasChildren ? 'notLoaded' : 'loaded',
    children: [],
  };
}

export async function fetchWikiPage(pageId: string): Promise<WikiPageFetchResult> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}`, {
    headers: headers(),
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (data.restricted && data.archived) return data as WikiRestrictedAccess;
  if (!res.ok) throw new Error(data.error || 'Failed to load page');
  return data.page as WikiPage;
}

export async function createWikiPage(body: {
  workspaceId: string;
  parentPageId?: string | null;
  title: string;
  contentMarkdown?: string;
}): Promise<WikiPage> {
  const res = await fetch(`${base()}/api/wiki/pages`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to create page');
  const data = await res.json();
  return data.page;
}

export async function updateWikiPage(
  pageId: string,
  body: {
    lastKnownVersionNumber: number;
    title?: string;
    contentMarkdown?: string;
    parentPageId?: string | null;
  }
): Promise<WikiPage> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}`, {
    method: 'PUT',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (res.status === 409) {
    const err = new Error('This page was modified by another user. Reload to see changes.');
    (err as any).code = 'VERSION_CONFLICT';
    throw err;
  }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to save page');
  const data = await res.json();
  return data.page;
}

export async function duplicateWikiPage(pageId: string): Promise<WikiPage> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/duplicate`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to duplicate page');
  const data = await res.json();
  return data.page;
}

/** NG-726-P19 — move page (+ descendants) to a parent in the same or another workspace. */
export async function moveWikiPage(
  pageId: string,
  body: { targetWorkspaceId: string; parentPageId?: string | null },
): Promise<WikiPage> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/move`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to move page');
  const data = await res.json();
  return data.page;
}

export async function archiveWikiPage(pageId: string): Promise<void> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/archive`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to archive page');
}

/** @deprecated Use archiveWikiPage — permanent delete only from Archive page */
export async function deleteWikiPage(pageId: string): Promise<void> {
  return archiveWikiPage(pageId);
}

export async function changeWikiPageParent(
  pageId: string,
  body: { lastKnownVersionNumber: number; parentPageId: string | null }
): Promise<WikiPage> {
  return updateWikiPage(pageId, body);
}

export async function reorderWikiPages(
  workspaceId: string,
  items: Array<{ id: string; sortOrder: number; parentPageId: string | null }>
): Promise<void> {
  const res = await fetch(`${base()}/api/wiki/pages/reorder`, {
    method: 'PATCH',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify({ workspaceId, items }),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error || 'Failed to reorder pages');
  }
}

export async function exportWikiPagePdf(pageId: string): Promise<Blob> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/export/pdf`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Could not export this page to PDF.');
  }
  return res.blob();
}

/* ─── NG-774 draft / lease ─────────────────────────────────────────────── */

export type WikiDraftTimingDto = {
  localIdleMs: number;
  serverIdleMs: number;
  maxUnsavedMs: number;
  heartbeatMs: number;
  leaseTtlMs: number;
  inactiveReleaseMs: number;
};

export type WikiDraftDto = {
  pageId: string;
  contentMarkdown: string;
  draftVersion: number;
  basePublishedVersion: number;
  contentHash: string;
  status: string;
  lastEditedByUserId: string;
  updatedAt: string;
  publishedVersion: number;
  hasUnpublishedDraft: boolean;
};

export type WikiEditLeaseDto = {
  pageId: string;
  holderUserId: string | null;
  holderName: string | null;
  sessionId: string | null;
  fencingToken: number | null;
  expiresAt: string | null;
  isHolder: boolean;
  pendingHandoff: {
    id: string;
    requesterUserId: string;
    requesterName: string | null;
    expiresAt: string;
  } | null;
};

export class WikiDraftApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'WikiDraftApiError';
    this.status = status;
    this.code = code;
  }
}

async function readWikiDraftError(res: Response): Promise<WikiDraftApiError> {
  const data = await res.json().catch(() => ({}));
  return new WikiDraftApiError(data.error || res.statusText, res.status, data.code);
}

export async function fetchWikiDraftClientConfig(): Promise<{
  enabled: boolean;
  timings: WikiDraftTimingDto;
}> {
  const res = await fetch(`${base()}/api/wiki/client-config`, {
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw await readWikiDraftError(res);
  return res.json();
}

export async function fetchWikiPageDraft(
  pageId: string,
  opts?: { ensure?: boolean }
): Promise<WikiDraftDto | null> {
  const q = opts?.ensure ? '?ensure=1' : '';
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/draft${q}`, {
    headers: headers(),
    credentials: 'include',
  });
  if (res.status === 404) return null;
  if (!res.ok) throw await readWikiDraftError(res);
  const data = await res.json();
  return data.draft as WikiDraftDto;
}

export async function putWikiPageDraft(
  pageId: string,
  body: {
    contentMarkdown: string;
    expectedDraftVersion: number;
    sessionId: string;
    fencingToken: number;
    idempotencyKey?: string;
  }
): Promise<WikiDraftDto | null> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/draft`, {
    method: 'PUT',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (res.status === 204) return null;
  if (!res.ok) throw await readWikiDraftError(res);
  const data = await res.json();
  return data.draft as WikiDraftDto;
}

export async function publishWikiPageDraft(
  pageId: string,
  body: {
    expectedPublishedVersion: number;
    expectedDraftVersion: number;
    sessionId: string;
    fencingToken: number;
    idempotencyKey?: string;
  }
): Promise<{ versionNumber: number; contentMarkdown: string }> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/publish`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await readWikiDraftError(res);
  const data = await res.json();
  return data.published;
}

export async function discardWikiPageDraft(
  pageId: string,
  body: { sessionId: string; fencingToken: number }
): Promise<void> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/draft/discard`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await readWikiDraftError(res);
}

export async function fetchWikiEditLease(pageId: string): Promise<WikiEditLeaseDto> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/edit-lease`, {
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw await readWikiDraftError(res);
  const data = await res.json();
  return data.lease as WikiEditLeaseDto;
}

export async function acquireWikiEditLease(
  pageId: string,
  body?: { sessionId?: string }
): Promise<WikiEditLeaseDto> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/edit-lease/acquire`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok) throw await readWikiDraftError(res);
  const data = await res.json();
  return data.lease as WikiEditLeaseDto;
}

export async function renewWikiEditLease(
  pageId: string,
  body: { sessionId: string; fencingToken: number }
): Promise<WikiEditLeaseDto> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/edit-lease/renew`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await readWikiDraftError(res);
  const data = await res.json();
  return data.lease as WikiEditLeaseDto;
}

export async function releaseWikiEditLease(
  pageId: string,
  body: { sessionId: string; fencingToken: number }
): Promise<WikiEditLeaseDto> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/edit-lease/release`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await readWikiDraftError(res);
  const data = await res.json();
  return data.lease as WikiEditLeaseDto;
}

export async function requestWikiEditHandoff(pageId: string): Promise<WikiEditLeaseDto> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/edit-lease/request`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw await readWikiDraftError(res);
  const data = await res.json();
  return data.lease as WikiEditLeaseDto;
}

export async function resolveWikiEditHandoff(
  pageId: string,
  body: { sessionId: string; fencingToken: number; accept: boolean; requestId?: string }
): Promise<WikiEditLeaseDto> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}/edit-lease/handoff`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await readWikiDraftError(res);
  const data = await res.json();
  return data.lease as WikiEditLeaseDto;
}
