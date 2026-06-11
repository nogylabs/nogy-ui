import { readGlobalSearchRecentItems } from '../../search/hooks/useGlobalSearchRecent';
import { fetchWikiTree, type WikiTreeNode } from '../api/wiki-api';
import type { WikiPagePickerItem } from '../components/WikiPagePickerModal';

const RECENT_LIMIT = 5;

export function flattenWikiTree(nodes: WikiTreeNode[]): WikiTreeNode[] {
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

function mergeUniqueItems(
  primary: WikiPagePickerItem[],
  fallback: WikiPagePickerItem[],
): WikiPagePickerItem[] {
  const seen = new Set<string>();
  const out: WikiPagePickerItem[] = [];
  for (const item of [...primary, ...fallback]) {
    if (seen.has(item.pageId)) continue;
    seen.add(item.pageId);
    out.push(item);
    if (out.length >= RECENT_LIMIT) break;
  }
  return out;
}

/** Top 5 wiki pages in the current workspace: personal recents first, then recently updated in-tree. */
export async function loadWikiPagePickerRecents(
  workspaceId: string,
  validPageIds: Set<string>,
  signal?: AbortSignal,
): Promise<WikiPagePickerItem[]> {
  const isInWorkspace = (pageId: string) =>
    validPageIds.size === 0 || validPageIds.has(pageId);

  const personal = readGlobalSearchRecentItems()
    .filter((item): item is Extract<typeof item, { kind: 'wiki' }> => item.kind === 'wiki')
    .filter(
      (item) => item.workspaceId === workspaceId && isInWorkspace(item.pageId),
    )
    .sort((a, b) => b.openedAt - a.openedAt)
    .map((item) => ({
      pageId: item.pageId,
      title: item.title,
      workspaceName: item.workspaceName,
      subtitle: 'Recently viewed',
    }));

  const tree = await fetchWikiTree(workspaceId);
  if (signal?.aborted) return personal.slice(0, RECENT_LIMIT);

  const inTreeIds = new Set(flattenWikiTree(tree).map((page) => page.id));
  const allowedIds =
    validPageIds.size > 0
      ? new Set([...validPageIds].filter((id) => inTreeIds.has(id)))
      : inTreeIds;

  const system = flattenWikiTree(tree)
    .filter((page) => allowedIds.has(page.id))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map((page) => ({
      pageId: page.id,
      title: page.title,
      workspaceName: 'Current workspace',
      subtitle: page.slug,
    }));

  return mergeUniqueItems(
    personal.filter((item) => allowedIds.has(item.pageId)),
    system,
  );
}
