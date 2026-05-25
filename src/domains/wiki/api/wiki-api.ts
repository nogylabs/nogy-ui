import { getToken } from '../../../shared/lib/auth';

const base = () => (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4001';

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
};

export async function fetchWikiTree(workspaceId: string): Promise<WikiTreeNode[]> {
  const res = await fetch(`${base()}/api/wiki/tree/${workspaceId}`, {
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load wiki tree');
  const data = await res.json();
  return data.tree ?? [];
}

export async function fetchWikiPage(pageId: string): Promise<WikiPage> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}`, {
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load page');
  const data = await res.json();
  return data.page;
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

export async function deleteWikiPage(pageId: string): Promise<void> {
  const res = await fetch(`${base()}/api/wiki/pages/${pageId}`, {
    method: 'DELETE',
    headers: headers(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to delete page');
}
