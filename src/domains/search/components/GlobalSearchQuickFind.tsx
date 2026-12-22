import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import {
  activityDetailPath,
  fullSearchPath,
  wikiPagePath,
  type GlobalSearchActivityHit,
  type GlobalSearchWikiHit,
} from '../api/global-search-api';
import { useGlobalSearchRecent } from '../hooks/useGlobalSearchRecent';
import { useGlobalSearchSuggest } from '../hooks/useGlobalSearchSuggest';
import GlobalSearchFooter from './GlobalSearchFooter';
import GlobalSearchResultsPanel from './GlobalSearchResultsPanel';
import type { GlobalSearchRow } from './GlobalSearchHitRow';

export default function GlobalSearchQuickFind() {
  const navigate = useNavigate();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [anchor, setAnchor] = useState<{ top: number; left: number; width: number } | null>(null);

  const { recentQueries, recentItems, pushRecentQuery, pushRecentItem } = useGlobalSearchRecent();
  const trimmed = q.trim();
  const liveMode = trimmed.length >= 2;
  const { loading, data } = useGlobalSearchSuggest(q, open && liveMode);

  const rows: GlobalSearchRow[] = useMemo(() => {
    if (liveMode) {
      const out: GlobalSearchRow[] = [];
      for (const hit of data.activities) {
        out.push({ type: 'activity', id: `a-${hit.id}`, hit });
      }
      for (const hit of data.wikiPages) {
        out.push({ type: 'wiki', id: `w-${hit.pageId}`, hit });
      }
      return out;
    }

    const out: GlobalSearchRow[] = [];
    for (const query of recentQueries) {
      out.push({ type: 'recent-query', id: `rq-${query}`, query });
    }
    for (const item of recentItems) {
      out.push({
        type: 'recent-item',
        id: `ri-${item.kind === 'activity' ? item.id : item.pageId}`,
        item,
      });
    }
    return out;
  }, [liveMode, data, recentQueries, recentItems]);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [q, liveMode]);

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  const goFullSearch = useCallback(() => {
    if (trimmed.length < 1) return;
    pushRecentQuery(trimmed);
    close();
    navigate(fullSearchPath(trimmed));
  }, [trimmed, pushRecentQuery, close, navigate]);

  const recordActivity = useCallback(
    (hit: GlobalSearchActivityHit) => {
      pushRecentItem({
        kind: 'activity',
        id: hit.id,
        key: hit.key,
        summary: hit.summary,
        workspaceId: hit.workspace.id,
        canonicalPath: hit.canonicalPath,
        workspaceName: hit.workspace.name,
        activityTypeIcon: hit.activityType.icon,
        activityTypeColor: hit.activityType.color,
        openedAt: Date.now(),
      });
    },
    [pushRecentItem],
  );

  const recordWiki = useCallback(
    (hit: GlobalSearchWikiHit) => {
      pushRecentItem({
        kind: 'wiki',
        id: hit.pageId,
        pageId: hit.pageId,
        title: hit.title,
        workspaceId: hit.workspace.id,
        canonicalPath: hit.canonicalPath,
        workspaceName: hit.workspace.name,
        openedAt: Date.now(),
      });
    },
    [pushRecentItem],
  );

  const activateRow = useCallback(
    (row: GlobalSearchRow) => {
      if (row.type === 'recent-query') {
        setQ(row.query);
        return;
      }
      if (row.type === 'recent-item') {
        const item = row.item;
        close();
        if (item.kind === 'activity') {
          navigate(activityDetailPath(item.workspaceId, item.id, item.canonicalPath));
        } else {
          navigate(wikiPagePath(item.workspaceId, item.pageId, item.canonicalPath));
        }
        return;
      }
      if (row.type === 'activity') {
        pushRecentQuery(trimmed);
        recordActivity(row.hit);
        close();
        navigate(activityDetailPath(row.hit.workspace.id, row.hit.id, row.hit.canonicalPath));
        return;
      }
      pushRecentQuery(trimmed);
      recordWiki(row.hit);
      close();
      navigate(wikiPagePath(row.hit.workspace.id, row.hit.pageId, row.hit.canonicalPath));
    },
    [close, navigate, pushRecentQuery, recordActivity, recordWiki, trimmed],
  );

  const updateAnchor = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setAnchor({ top: rect.bottom + 6, left: rect.left, width: Math.max(rect.width, 480) });
  }, []);

  useEffect(() => {
    if (!open) return;
    updateAnchor();
    window.addEventListener('resize', updateAnchor);
    window.addEventListener('scroll', updateAnchor, true);
    return () => {
      window.removeEventListener('resize', updateAnchor);
      window.removeEventListener('scroll', updateAnchor, true);
    };
  }, [open, q, updateAnchor]);

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (wrapRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const editable = target?.isContentEditable;
      const inOtherField =
        (tag === 'INPUT' || tag === 'TEXTAREA' || editable) &&
        !inputRef.current?.contains(target as Node) &&
        target !== inputRef.current;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }

      if (!open) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        inputRef.current?.blur();
        return;
      }

      if (inOtherField) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (rows.length === 0 ? -1 : i < rows.length - 1 ? i + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (rows.length === 0 ? -1 : i <= 0 ? rows.length - 1 : i - 1));
      } else if (e.key === 'Enter') {
        if (selectedIndex >= 0 && rows[selectedIndex]) {
          e.preventDefault();
          activateRow(rows[selectedIndex]);
        } else if (trimmed.length >= 1) {
          e.preventDefault();
          goFullSearch();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, selectedIndex, trimmed, rows, activateRow, goFullSearch]);

  const showHint = open && !liveMode && trimmed.length === 1;
  const showLiveEmpty = liveMode && !loading && rows.length === 0;

  const panel =
    open && anchor
      ? createPortal(
          <div
            ref={panelRef}
            style={{
              position: 'fixed',
              top: anchor.top,
              left: anchor.left,
              width: anchor.width,
              zIndex: 1100,
              background: 'var(--ng-surface-panel, #fff)',
              border: '1px solid #EAECF0',
              borderRadius: 8,
              boxShadow: '0 12px 24px rgba(16, 24, 40, 0.12)',
            }}
            aria-label="Search dialog"
          >
            <GlobalSearchResultsPanel
              rows={rows}
              selectedIndex={selectedIndex}
              onSelectRow={activateRow}
              loading={loading && liveMode}
              q={q}
              showLiveEmpty={showLiveEmpty}
              showHint={showHint}
            />
            <GlobalSearchFooter q={q} onNavigate={goFullSearch} />
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <div
        ref={wrapRef}
        style={{
          ...searchWrapStyle,
          width: open ? 520 : 280,
          transition: 'width 0.15s ease',
        }}
      >
        <Search size={16} style={{ color: '#667085', flexShrink: 0 }} />
        <input
          ref={inputRef}
          type="search"
          value={q}
          placeholder="Search…"
          aria-label="Search"
          aria-expanded={open}
          aria-controls="global-search-results"
          style={searchInputStyle}
          onFocus={() => {
            setOpen(true);
            updateAnchor();
          }}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && selectedIndex < 0) {
              e.preventDefault();
              goFullSearch();
            }
          }}
        />
        {open ? (
          <span style={shortcutHintStyle} aria-hidden>
            esc
          </span>
        ) : (
          <span style={shortcutHintStyle} aria-hidden>
            ⌘K
          </span>
        )}
      </div>
      {panel}
    </>
  );
}

const searchWrapStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
};

const searchInputStyle: React.CSSProperties = {
  border: 'none',
  outline: 'none',
  fontSize: 14,
  width: '100%',
  background: 'transparent',
  minWidth: 0,
};

const shortcutHintStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#98A2B3',
  flexShrink: 0,
  border: '1px solid #EAECF0',
  borderRadius: 4,
  padding: '1px 5px',
  lineHeight: 1.4,
};
