import { useCallback, useState } from 'react';
import { Search } from 'lucide-react';
import GlobalSearchHitRow from '../../search/components/GlobalSearchHitRow';
import type { GlobalSearchWikiHit } from '../../search/api/global-search-api';
import { useDebouncedSearch } from '../../search/hooks/useDebouncedSearch';
import { searchWikiPages, type WikiSearchHit } from '../api/wiki-attachments-api';

type Props = {
  workspaceId: string;
  workspaceName?: string;
  onSelectPage: (pageId: string, canonicalPath?: string) => void;
};

function toGlobalWikiHit(hit: WikiSearchHit, workspaceId: string, workspaceName: string): GlobalSearchWikiHit {
  return {
    pageId: hit.pageId,
    canonicalPath: hit.canonicalPath,
    title: hit.title,
    slug: hit.slug,
    snippet: hit.snippet,
    titleMatch: hit.titleMatch,
    workspace: { id: workspaceId, name: workspaceName },
  };
}

export default function WikiSidebarSearch({ workspaceId, workspaceName = '', onSelectPage }: Props) {
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);

  const fetchFn = useCallback(
    (trimmed: string, signal: AbortSignal) => searchWikiPages(workspaceId, trimmed, signal),
    [workspaceId],
  );

  const { loading, data: hits } = useDebouncedSearch<WikiSearchHit[]>(
    q,
    focused,
    [],
    fetchFn,
    [workspaceId],
  );

  const showDropdown = focused && q.trim().length >= 2;

  return (
    <div className="wiki-search-wrap">
      <Search className="wiki-search-input-icon" size={14} />
      <input
        className="wiki-search-input"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        placeholder="Search pages..."
      />
      {showDropdown && (
        <div className="wiki-search-dropdown" role="listbox">
          {loading && (
            <div style={{ padding: '8px 12px', fontSize: 12, color: '#667085' }}>Searching…</div>
          )}
          {!loading && hits.length === 0 && (
            <div style={{ padding: '8px 12px', fontSize: 12, color: '#667085' }}>No results</div>
          )}
          {!loading &&
            hits.slice(0, 6).map((h) => (
              <GlobalSearchHitRow
                key={h.pageId}
                row={{
                  type: 'wiki',
                  id: h.pageId,
                  hit: toGlobalWikiHit(h, workspaceId, workspaceName),
                }}
                onSelect={() => {
                  onSelectPage(h.pageId, h.canonicalPath);
                  setQ('');
                  setFocused(false);
                }}
              />
            ))}
        </div>
      )}
    </div>
  );
}
