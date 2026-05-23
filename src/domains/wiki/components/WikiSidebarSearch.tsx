import { useCallback, useEffect, useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { searchWikiPages, type WikiSearchHit } from '../api/wiki-attachments-api';

type Props = {
  workspaceId: string;
  onSelectPage: (pageId: string) => void;
};

export default function WikiSidebarSearch({ workspaceId, onSelectPage }: Props) {
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const [hits, setHits] = useState<WikiSearchHit[]>([]);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(async () => {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setHits([]);
      return;
    }
    setLoading(true);
    try {
      const items = await searchWikiPages(workspaceId, trimmed);
      setHits(items);
    } catch {
      setHits([]);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, q]);

  useEffect(() => {
    const t = setTimeout(() => void runSearch(), 300);
    return () => clearTimeout(t);
  }, [runSearch]);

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
        <div className="wiki-search-dropdown">
          {loading && (
            <div style={{ padding: '8px 12px', fontSize: 12, color: '#667085' }}>Searching…</div>
          )}
          {!loading && hits.length === 0 && (
            <div style={{ padding: '8px 12px', fontSize: 12, color: '#667085' }}>No results</div>
          )}
          {!loading &&
            hits.slice(0, 6).map((h) => (
              <button
                key={h.pageId}
                type="button"
                className="wiki-search-hit"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelectPage(h.pageId);
                  setQ('');
                  setFocused(false);
                }}
              >
                <FileText size={14} color="#667085" />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {h.title}
                </span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
