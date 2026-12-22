import { activityHref } from '../../../shared/routing/readable-path';
export type GlobalSearchActivityHit = {
  canonicalPath?: string;
  id: string;
  key: string;
  summary: string;
  snippet: string | null;
  workspace: { id: string; slug: string; name: string };
  activityType: { key: string; name: string; icon: string | null; color: string | null };
  currentStatus: { key: string; name: string; category: string; color: string | null };
};

export type GlobalSearchWikiHit = {
  canonicalPath?: string;
  pageId: string;
  title: string;
  slug: string;
  snippet: string;
  titleMatch: boolean;
  workspace: { id: string; name: string };
};

export type GlobalSearchResponse = {
  activities: GlobalSearchActivityHit[];
  wikiPages: GlobalSearchWikiHit[];
};

function apiBase(): string {
  return (window as any)._env_?.REACT_APP_API_BASE_URL as string;
}

export async function fetchGlobalSearch(q: string, signal?: AbortSignal): Promise<GlobalSearchResponse> {
  const token = localStorage.getItem('token');
  const params = new URLSearchParams({ q: q.trim() });
  const res = await fetch(`${apiBase()}/api/global-search?${params.toString()}`, {
    credentials: 'include',
    signal,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    throw new Error(`Global search failed (${res.status})`);
  }
  const data = (await res.json()) as GlobalSearchResponse;
  return {
    activities: Array.isArray(data.activities) ? data.activities : [],
    wikiPages: Array.isArray(data.wikiPages) ? data.wikiPages : [],
  };
}

export function activityDetailPath(workspaceId: string, activityId: string, canonicalPath?: string): string {
  return activityHref(workspaceId, activityId, canonicalPath);
}

export { wikiPagePath } from '../../wiki/utils/wiki-page-path';

export function fullSearchPath(q: string): string {
  return `/home/search?q=${encodeURIComponent(q.trim())}`;
}
