import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, FilePlus2, FileText } from 'lucide-react';
import MobileCursorFeed, { formatFeedTime } from '../../../shared/components/MobileCursorFeed';
import { useCursorInfiniteFeed } from '../../../shared/hooks/useCursorInfiniteFeed';
import { showToast } from '../../../shared/components/toast';
import MobileActivityCreateFab from '../../activities/components/MobileActivityCreateFab';
import WikiCreatePageModal from '../components/WikiCreatePageModal';
import { createWikiPage, fetchWikiBranch } from '../api/wiki-api';
import { WIKI_HOME_TITLE } from '../utils/wiki-tree';
import { wikiPagePath } from '../utils/wiki-page-path';
import type { WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import '../styles/wiki-shell.css';
import { fetchWikiSearchFeed, knowledgeSearchParams, type WikiSearchFeedItem } from '../../search/api/knowledge-search-api';

type FeedRow = WikiSearchFeedItem & { id: string };

export default function MobileWikiFeedPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState(params.get('q') ?? '');
  const workspaceId = params.get('workspaceIds');
  const sort = params.get('sort') === 'createdAt:desc' ? 'createdAt:desc' : 'updatedAt:desc';
  const sortBy = sort.startsWith('createdAt') ? 'createdAt' : 'updatedAt';
  const appliedQ = useRetainedQuery(draft);
  const queryKey = `${workspaceId ?? ''}|${sort}|${appliedQ}`;

  const fetchPage = useMemo(() => {
    return (cursor: string | null, signal: AbortSignal) =>
      fetchWikiSearchFeed(knowledgeSearchParams({
        q: appliedQ,
        workspaceId,
        sort,
        cursor,
      }), signal).then((page) => ({
        ...page,
        items: page.items.map((item) => ({ ...item, id: item.pageId })),
      }));
  }, [appliedQ, sort, workspaceId]);

  const feed = useCursorInfiniteFeed<FeedRow>({
    feedKey: 'wiki',
    queryKey,
    fetchPage,
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [workspaces, setWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const singleWorkspaceId = workspaceId && !workspaceId.includes(',') ? workspaceId : null;
  const selectedWorkspaceId = (() => {
    if (singleWorkspaceId) return singleWorkspaceId;
    try {
      return sessionStorage.getItem('nogira.selectedWorkspaceId');
    } catch {
      return null;
    }
  })();

  useEffect(() => {
    const base = (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || '';
    const token = localStorage.getItem('token');
    fetch(`${base}/api/workspaces`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((response) => (response.ok ? response.json() : []))
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setWorkspaces(list.map((workspace: WorkspaceSelectorOption) => ({
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
          type: workspace.type,
        })));
      })
      .catch(() => setWorkspaces([]));
  }, []);

  const openCreate = () => setCreateOpen(true);

  const handleCreate = async (title: string, chosenWorkspaceId?: string) => {
    const targetWorkspaceId = chosenWorkspaceId || selectedWorkspaceId;
    if (!targetWorkspaceId || creating) return;
    setCreating(true);
    try {
      const root = await fetchWikiBranch(targetWorkspaceId, { parentId: 'root', limit: 50 });
      const home = root.items.find((item) => item.title === WIKI_HOME_TITLE);
      const created = await createWikiPage({
        workspaceId: targetWorkspaceId,
        parentPageId: home?.id ?? null,
        title,
        contentMarkdown: '',
      });
      setCreateOpen(false);
      navigate(wikiPagePath(targetWorkspaceId, created.id), {
        state: { wikiNav: true, startEditing: true },
      });
    } catch (e: unknown) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Create failed' });
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
    <MobileCursorFeed
      rootRef={feed.rootRef}
      sentinelRef={feed.sentinelRef}
      title="Wiki"
      draft={draft}
      onDraft={setDraft}
      hint={draft.trim().length === 1 ? 'Type at least 2 characters to search.' : null}
      sort={sortBy}
      onSort={(next) => {
        const nextParams = new URLSearchParams(params);
        nextParams.set('sort', `${next}:desc`);
        setParams(nextParams, { replace: true });
      }}
      loading={feed.loading}
      loadingMore={feed.loadingMore}
      error={feed.error}
      empty={feed.items.length === 0}
      emptyTitle={appliedQ ? 'No matching pages' : 'No wiki pages yet'}
      emptyMessage={appliedQ ? 'Try a different search.' : 'Pages you can view will show up here.'}
      canLoadMore={Boolean(feed.nextCursor)}
      onRetry={feed.refresh}
      skeletonLayout="wiki-search-mobile"
    >
      {feed.items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => navigate(wikiPagePath(item.workspace.id, item.pageId), { state: { wikiNav: true } })}
          style={rowStyle}
        >
          <FileText size={18} color="#344054" style={{ flexShrink: 0 }} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={itemTitleStyle}>{item.title}</span>
            <span style={metaStyle}>
              {item.workspace.name} · {sortBy === 'createdAt' ? 'Created' : 'Updated'} {formatFeedTime(sortBy === 'createdAt' ? item.createdAt : item.updatedAt)}
            </span>
            {item.snippet ? <span style={snippetStyle}>{item.snippet}</span> : null}
          </span>
          <ChevronRight size={16} color="#98A2B3" />
        </button>
      ))}
    </MobileCursorFeed>
    <MobileActivityCreateFab
      label="Create wiki page"
      text="Create"
      icon={FilePlus2}
      onClick={openCreate}
    />
    <WikiCreatePageModal
      open={createOpen}
      onClose={() => setCreateOpen(false)}
      workspaces={workspaces}
      initialWorkspaceId={selectedWorkspaceId}
      onCreate={(title, workspace) => void handleCreate(title, workspace)}
    />
    </>
  );
}

function useRetainedQuery(draft: string) {
  const [applied, setApplied] = useState(() => (draft.trim().length >= 2 ? draft.trim() : ''));
  useEffect(() => {
    const trimmed = draft.trim();
    if (trimmed.length === 1) return;
    const handle = window.setTimeout(() => setApplied(trimmed), trimmed.length === 0 ? 0 : 300);
    return () => window.clearTimeout(handle);
  }, [draft]);
  return applied;
}

const rowStyle: CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  padding: '12px 0',
  border: 0,
  borderBottom: '1px solid #EAECF0',
  background: 'transparent',
  textAlign: 'left',
  cursor: 'pointer',
};
const itemTitleStyle: CSSProperties = { display: 'block', fontSize: 15, fontWeight: 600, color: '#101828' };
const metaStyle: CSSProperties = { display: 'block', marginTop: 2, fontSize: 12, color: '#667085' };
const snippetStyle: CSSProperties = { display: 'block', marginTop: 4, fontSize: 13, color: '#344054' };
