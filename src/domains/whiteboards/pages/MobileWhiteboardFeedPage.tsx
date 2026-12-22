import { readablePath } from '../../../shared/routing/readable-path';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, Presentation } from 'lucide-react';
import MobileCursorFeed, { formatFeedTime } from '../../../shared/components/MobileCursorFeed';
import { useCursorInfiniteFeed } from '../../../shared/hooks/useCursorInfiniteFeed';
import {
  fetchWhiteboardSearchFeed,
  knowledgeSearchParams,
  type WhiteboardSearchFeedItem,
} from '../../search/api/knowledge-search-api';

export default function MobileWhiteboardFeedPage() {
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
      fetchWhiteboardSearchFeed(knowledgeSearchParams({
        q: appliedQ,
        workspaceId,
        sort,
        cursor,
      }), signal);
  }, [appliedQ, sort, workspaceId]);

  const feed = useCursorInfiniteFeed<WhiteboardSearchFeedItem>({
    feedKey: 'whiteboards',
    queryKey,
    fetchPage,
  });

  return (
    <MobileCursorFeed
      rootRef={feed.rootRef}
      sentinelRef={feed.sentinelRef}
      title="Whiteboards"
      draft={draft}
      onDraft={setDraft}
      hint={draft.trim().length === 1 ? 'Type at least 2 characters to search.' : null}
      sort={sortBy}
      onSort={(next) => {
        const nextParams = new URLSearchParams(params);
        nextParams.set('sort', `${next}:desc`);
        setParams(nextParams, { replace: true });
      }}
      totalCount={feed.totalCount}
      loading={feed.loading}
      loadingMore={feed.loadingMore}
      error={feed.error}
      empty={feed.items.length === 0}
      emptyTitle={appliedQ ? 'No matching whiteboards' : 'No whiteboards yet'}
      emptyMessage={appliedQ ? 'Try a different search.' : 'Boards you can view will show up here.'}
      canLoadMore={Boolean(feed.nextCursor)}
      onRetry={feed.refresh}
    >
      {feed.items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => navigate(readablePath(item.canonicalPath, `/workspaces/${item.workspace.id}/whiteboards/${item.id}`))}
          style={rowStyle}
        >
          <Presentation size={18} color="#344054" style={{ flexShrink: 0 }} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={itemTitleStyle}>{item.title}</span>
            <span style={metaStyle}>
              {item.workspace.name} · {sortBy === 'createdAt' ? 'Created' : 'Updated'} {formatFeedTime(sortBy === 'createdAt' ? item.createdAt : item.updatedAt)}
            </span>
          </span>
          <ChevronRight size={16} color="#98A2B3" />
        </button>
      ))}
    </MobileCursorFeed>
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
