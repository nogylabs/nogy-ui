import { getToken } from '../../../shared/lib/auth';

const base = () => (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4001';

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
  id: string;
  title: string;
  slug: string;
  sortOrder: number;
  versionNumber: number;
  updatedAt: string;
  children: WikiTreeNode[];
};

export type WikiPage = {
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

export async function fetchWikiTree(workspaceId: string): Promise<WikiTreeNode[]> {
  const res = await fetch(`${base()}/api/wiki/tree/${workspaceId}`, {
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load wiki tree');
  const data = await res.json();
  return data.tree ?? [];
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
