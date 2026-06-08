import { readGlobalSearchRecentItems, type GlobalSearchRecentItem } from '../../search/hooks/useGlobalSearchRecent';
import { fetchWikiTree, type WikiTreeNode } from '../../wiki/api/wiki-api';
import { listWhiteboards } from '../../whiteboards/api/whiteboard-api';
import type { RelationshipEndpointType } from '../api/relationships-api';

export type RelationshipLinkSearchResult = {
  id: string;
  type: RelationshipEndpointType;
  key?: string;
  title: string;
  workspaceId: string;
  workspaceName: string;
  subtitle?: string;
};

const RECENT_LIMIT = 5;

function apiBase(): string {
  return (window as unknown as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_
    ?.REACT_APP_API_BASE_URL as string;
}

function flattenWikiTree(nodes: WikiTreeNode[]): WikiTreeNode[] {
  const out: WikiTreeNode[] = [];
  const walk = (list: WikiTreeNode[]) => {
    for (const node of list) {
      out.push(node);
      if (node.children.length > 0) walk(node.children);
    }
  };
  walk(nodes);
  return out;
}

function mapPersonalRecent(
  item: GlobalSearchRecentItem,
  category: RelationshipEndpointType,
): RelationshipLinkSearchResult | null {
  if (category === 'ACTIVITY' && item.kind === 'activity') {
    return {
      id: item.id,
      type: 'ACTIVITY',
      key: item.key,
      title: item.summary,
      workspaceId: item.workspaceId,
      workspaceName: item.workspaceName,
      subtitle: 'Recently viewed',
    };
  }
  if (category === 'WIKI_PAGE' && item.kind === 'wiki') {
    return {
      id: item.pageId,
      type: 'WIKI_PAGE',
      title: item.title,
      workspaceId: item.workspaceId,
      workspaceName: item.workspaceName,
      subtitle: 'Recently viewed',
    };
  }
  return null;
}

async function loadSystemRecentActivities(
  workspaceId: string,
  excludeActivityId: string,
  signal: AbortSignal,
): Promise<RelationshipLinkSearchResult[]> {
  const token = localStorage.getItem('token');
  const res = await fetch(
    `${apiBase()}/api/workspaces/${workspaceId}/activities?listMode=flat&limit=${RECENT_LIMIT + 4}`,
    {
      credentials: 'include',
      signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    },
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { items?: unknown[]; activities?: unknown[] };
  const rows = (Array.isArray(data.items) ? data.items : data.activities) ?? [];
  return rows
    .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
    .filter((row) => String(row.id) !== excludeActivityId)
    .slice(0, RECENT_LIMIT)
    .map((row) => {
      const activityType = row.activityType as { name?: string } | undefined;
      const workspace = row.workspace as { name?: string } | undefined;
      return {
        id: String(row.id),
        type: 'ACTIVITY' as const,
        key: typeof row.key === 'string' ? row.key : undefined,
        title: typeof row.summary === 'string' ? row.summary : 'Activity',
        workspaceId: typeof row.workspaceId === 'string' ? row.workspaceId : workspaceId,
        workspaceName: workspace?.name || 'Workspace',
        subtitle: activityType?.name || 'Recently updated',
      };
    });
}

async function loadSystemRecentWikiPages(
  workspaceId: string,
  signal: AbortSignal,
): Promise<RelationshipLinkSearchResult[]> {
  const tree = await fetchWikiTree(workspaceId);
  if (signal.aborted) return [];
  return flattenWikiTree(tree)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, RECENT_LIMIT)
    .map((page) => ({
      id: page.id,
      type: 'WIKI_PAGE' as const,
      title: page.title,
      workspaceId,
      workspaceName: 'Current workspace',
      subtitle: page.slug,
    }));
}

async function loadSystemRecentWhiteboards(
  workspaceId: string,
  signal: AbortSignal,
): Promise<RelationshipLinkSearchResult[]> {
  const data = await listWhiteboards(workspaceId, { pageSize: RECENT_LIMIT });
  if (signal.aborted) return [];
  return (data.items ?? [])
    .slice()
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, RECENT_LIMIT)
    .map((board) => ({
      id: board.id,
      type: 'WHITEBOARD' as const,
      title: board.title,
      workspaceId,
      workspaceName: 'Current workspace',
      subtitle: board.description || 'Whiteboard',
    }));
}

function mergeUnique(
  primary: RelationshipLinkSearchResult[],
  fallback: RelationshipLinkSearchResult[],
  excludeId?: string,
): RelationshipLinkSearchResult[] {
  const seen = new Set<string>();
  const out: RelationshipLinkSearchResult[] = [];
  for (const item of [...primary, ...fallback]) {
    if (excludeId && item.id === excludeId) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
    if (out.length >= RECENT_LIMIT) break;
  }
  return out;
}

/** Top 5 link targets: personal recents first, then workspace recently updated entities. */
export async function loadRelationshipLinkRecents(params: {
  category: RelationshipEndpointType;
  workspaceId: string;
  activityId: string;
  signal?: AbortSignal;
}): Promise<RelationshipLinkSearchResult[]> {
  const signal = params.signal ?? new AbortController().signal;
  const personal = readGlobalSearchRecentItems()
    .sort((a, b) => b.openedAt - a.openedAt)
    .map((item) => mapPersonalRecent(item, params.category))
    .filter((item): item is RelationshipLinkSearchResult => item !== null);

  let system: RelationshipLinkSearchResult[] = [];
  if (params.category === 'ACTIVITY') {
    system = await loadSystemRecentActivities(params.workspaceId, params.activityId, signal);
  } else if (params.category === 'WIKI_PAGE') {
    system = await loadSystemRecentWikiPages(params.workspaceId, signal);
  } else {
    system = await loadSystemRecentWhiteboards(params.workspaceId, signal);
  }

  return mergeUnique(personal, system, params.category === 'ACTIVITY' ? params.activityId : undefined);
}
