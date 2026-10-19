import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { fetchGlobalSearch, type GlobalSearchActivityHit } from '../../search/api/global-search-api';
import { useDebouncedSearch } from '../../search/hooks/useDebouncedSearch';
import GlobalSearchHitRow, { type GlobalSearchRow } from '../../search/components/GlobalSearchHitRow';

type Props = {
  open: boolean;
  title?: string;
  onClose: () => void;
  onSelect: (activity: GlobalSearchActivityHit) => void | Promise<void>;
};

export default function InsertActivityReferenceModal({
  open,
  title = 'Insert activity reference',
  onClose,
  onSelect,
}: Props) {
  const [query, setQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSubmitting(false);
      setSelectedIndex(0);
    }
  }, [open]);

  const searchFn = async (trimmed: string, signal: AbortSignal) => {
    const data = await fetchGlobalSearch(trimmed, signal);
    return data.activities;
  };

  const { loading, error, data: activities } = useDebouncedSearch<GlobalSearchActivityHit[]>(
    query,
    open,
    [],
    searchFn,
    [],
  );

  const rows: GlobalSearchRow[] = (activities ?? []).map((hit) => ({
    type: 'activity' as const,
    id: hit.id,
    hit,
  }));

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, rows.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (rows.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (i + 1) % rows.length);
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (i - 1 + rows.length) % rows.length);
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const row = rows[selectedIndex];
        if (row?.type === 'activity') void pick(row.hit);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, rows, selectedIndex]);

  const pick = async (hit: GlobalSearchActivityHit) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSelect(hit);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="wiki-entity-modal-overlay" onClick={onClose}>
      <div className="wiki-entity-modal" style={{ width: 'min(520px, 100%)' }} onClick={(e) => e.stopPropagation()}>
        <div className="wiki-entity-modal-header">
          <h3>{title}</h3>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#667085' }}>
            Search activities across the instance. A <strong>Reference</strong> link is created automatically.
          </p>
        </div>
        <div className="wiki-entity-modal-body">
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: '#667085' }} />
            <input
              className="wiki-entity-modal-search"
              style={{ paddingLeft: 32 }}
              placeholder="Search by key or title…"
              value={query}
              autoFocus
              disabled={submitting}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {loading ? <div className="wiki-entity-modal-item-sub">Searching…</div> : null}
          {error ? (
            <div className="wiki-entity-modal-item-sub" style={{ color: '#B42318' }}>
              {error}
            </div>
          ) : null}
          <div role="listbox" aria-label="Activity search results" style={{ maxHeight: 360, overflowY: 'auto' }}>
            {!loading && query.trim().length < 1 ? (
              <div className="wiki-entity-modal-item-sub">Type to search activities (FTS).</div>
            ) : null}
            {!loading && query.trim().length >= 1 && rows.length === 0 ? (
              <div className="wiki-entity-modal-item-sub">No activities found.</div>
            ) : null}
            {rows.map((row, index) => (
              <GlobalSearchHitRow
                key={row.id}
                row={row}
                selected={index === selectedIndex}
                onSelect={() => {
                  if (row.type === 'activity') void pick(row.hit);
                }}
              />
            ))}
          </div>
        </div>
        <div className="wiki-entity-modal-actions">
          <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
