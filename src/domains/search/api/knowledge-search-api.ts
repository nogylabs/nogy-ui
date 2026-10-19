export type KnowledgeWorkspace = { id: string; name: string; slug: string };

export type WikiSearchFeedItem = {
  pageId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  snippet: string | null;
  workspace: KnowledgeWorkspace;
};

export type WhiteboardSearchFeedItem = {
  id: string;
  title: string;
  description: string | null;
  elementCount: number;
  createdAt: string;
  updatedAt: string;
  workspace: KnowledgeWorkspace;
};

type FeedResponse<T> = {
  items: T[];
  nextCursor: string | null;
  totalCount: number;
};

function apiBase() {
  return (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
}

async function fetchFeed<T>(path: string, params: URLSearchParams, signal: AbortSignal): Promise<FeedResponse<T>> {
  const token = localStorage.getItem('token');
  const res = await fetch(`${apiBase()}/api/search/${path}?${params.toString()}`, {
    credentials: 'include',
    signal,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) throw new Error(`Failed to load results (${res.status})`);
  const data = (await res.json()) as FeedResponse<T>;
  return {
    items: Array.isArray(data.items) ? data.items : [],
    nextCursor: data.nextCursor ?? null,
    totalCount: typeof data.totalCount === 'number' ? data.totalCount : 0,
  };
}

export function fetchWikiSearchFeed(params: URLSearchParams, signal: AbortSignal) {
  return fetchFeed<WikiSearchFeedItem>('wiki', params, signal);
}

export function fetchWhiteboardSearchFeed(params: URLSearchParams, signal: AbortSignal) {
  return fetchFeed<WhiteboardSearchFeedItem>('whiteboard', params, signal);
}

export function knowledgeSearchParams(args: {
  q: string;
  workspaceId: string | null;
  sort: string;
  cursor: string | null;
}) {
  const params = new URLSearchParams();
  params.set('pageSize', '20');
  params.set('sort', args.sort);
  if (args.q) params.set('q', args.q);
  if (args.workspaceId) params.set('workspaceIds', args.workspaceId);
  if (args.cursor) params.set('cursor', args.cursor);
  return params;
}
