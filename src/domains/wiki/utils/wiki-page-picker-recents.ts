import { readGlobalSearchRecentItems } from '../../search/hooks/useGlobalSearchRecent';
import {
  fetchWikiSearchFeed,
  knowledgeSearchParams,
} from '../../search/api/knowledge-search-api';
import type { WikiPagePickerItem } from '../components/WikiPagePickerModal';

const RECENT_LIMIT = 5;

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

/** Top 5 wiki pages: personal recents first, then workspace search feed (no full tree). */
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

  const abort = signal ?? new AbortController().signal;
  let system: WikiPagePickerItem[] = [];
  try {
    const feed = await fetchWikiSearchFeed(
      knowledgeSearchParams({
        q: '',
        workspaceId,
        sort: 'updatedAt:desc',
        cursor: null,
      }),
      abort,
    );
    system = feed.items
      .filter((item) => isInWorkspace(item.pageId))
      .slice(0, RECENT_LIMIT)
      .map((item) => ({
        pageId: item.pageId,
        title: item.title,
        workspaceName: item.workspace.name || 'Current workspace',
        subtitle: 'Recently updated',
      }));
  } catch {
    system = [];
  }

  return mergeUniqueItems(personal, system);
}
