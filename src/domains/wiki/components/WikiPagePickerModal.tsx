import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileCode, Search } from 'lucide-react';
import { useDebouncedSearch } from '../../search/hooks/useDebouncedSearch';
import { searchWikiPages } from '../api/wiki-attachments-api';
import { loadWikiPagePickerRecents } from '../utils/wiki-page-picker-recents';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';

export type WikiPagePickerItem = {
  pageId: string;
  title: string;
  workspaceName: string;
  subtitle?: string;
};

type Props = {
  open: boolean;
  title: string;
  subtitle: string;
  workspaceId: string;
  /** When set, the dialog can switch or clear the workspace the parent search uses. */
  workspaces?: WorkspaceSelectorOption[];
  onWorkspaceChange?: (workspaceId: string | null) => void;
  workspaceLabel?: string;
  confirmLabel?: string;
  excludePageIds?: Set<string>;
  validPageIds?: Set<string>;
  pinnedItems?: WikiPagePickerItem[];
  submitting?: boolean;
  onClose: () => void;
  onConfirm: (pageId: string) => Promise<void>;
};

export default function WikiPagePickerModal({
  open,
  title,
  subtitle,
  workspaceId,
  workspaces,
  onWorkspaceChange,
  workspaceLabel = 'Current workspace',
  confirmLabel = 'Select page',
  excludePageIds,
  validPageIds,
  pinnedItems = [],
  submitting = false,
  onClose,
  onConfirm,
}: Props) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<WikiPagePickerItem | null>(null);
  const [recentItems, setRecentItems] = useState<WikiPagePickerItem[]>([]);
  const [recentLoading, setRecentLoading] = useState(false);
  const [recentError, setRecentError] = useState<string | null>(null);

  const isExcluded = useCallback(
    (pageId: string) => Boolean(excludePageIds?.has(pageId)),
    [excludePageIds]
  );

  const isAllowed = useCallback(
    (pageId: string) => {
      if (isExcluded(pageId)) return false;
      if (validPageIds && !validPageIds.has(pageId)) return false;
      return true;
    },
    [isExcluded, validPageIds]
  );

  const filterItems = useCallback(
    (items: WikiPagePickerItem[]) => items.filter((item) => isAllowed(item.pageId)),
    [isAllowed]
  );

  const reset = useCallback(() => {
    setQuery('');
    setSelected(null);
    setRecentItems([]);
    setRecentLoading(false);
    setRecentError(null);
  }, []);

  const close = useCallback(() => {
    reset();
    onClose();
  }, [onClose, reset]);

  useCancelOnEscape(open, close);

  useEffect(() => {
    if (!open) return;
    reset();
  }, [open, reset]);

  useEffect(() => {
    setSelected(null);
    setQuery('');
  }, [workspaceId]);

  useEffect(() => {
    if (!open) return;
    if (!workspaceId) {
      setRecentItems([]);
      setRecentLoading(false);
      setRecentError(null);
      return;
    }
    const controller = new AbortController();
    setRecentLoading(true);
    setRecentError(null);
    void loadWikiPagePickerRecents(
      workspaceId,
      validPageIds ?? new Set<string>(),
      controller.signal,
    )
      .then((items) => {
        if (controller.signal.aborted) return;
        setRecentItems(filterItems(items));
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setRecentError(err instanceof Error ? err.message : 'Failed to load recent pages');
          setRecentItems([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRecentLoading(false);
      });
    return () => controller.abort();
  }, [filterItems, open, validPageIds, workspaceId]);

  const searchFn = useCallback(
    async (trimmed: string, signal: AbortSignal): Promise<WikiPagePickerItem[]> => {
      if (!workspaceId) return [];
      const items = await searchWikiPages(workspaceId, trimmed, signal);
      return filterItems(
        items.map((item) => ({
          pageId: item.pageId,
          title: item.title,
          workspaceName: workspaceLabel,
          subtitle: item.snippet || item.slug,
        }))
      );
    },
    [filterItems, workspaceId, workspaceLabel]
  );

  const { loading, error, data } = useDebouncedSearch<WikiPagePickerItem[]>(
    query,
    open,
    [],
    searchFn,
    [workspaceId, validPageIds, excludePageIds]
  );

  const visiblePinned = useMemo(() => filterItems(pinnedItems), [filterItems, pinnedItems]);

  const handleConfirm = async () => {
    if (!selected || submitting) return;
    await onConfirm(selected.pageId);
    close();
  };

  if (!open) return null;

  const renderRow = (item: WikiPagePickerItem, key: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setSelected(item)}
      style={{
        ...resultRowStyle,
        ...(selected?.pageId === item.pageId ? selectedResultRowStyle : null),
      }}
    >
      <span style={resultIconStyle}>
        <FileCode size={15} color="#667085" />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={resultTitleStyle}>{item.title}</span>
        <span style={resultMetaStyle}>
          {item.workspaceName}
          {item.subtitle ? ` · ${item.subtitle}` : ''}
        </span>
      </span>
    </button>
  );

  return (
    <div style={overlayStyle} onClick={close} role="dialog" aria-modal="true">
      <div style={modalStyle} onClick={(event) => event.stopPropagation()}>
        <div style={headerStyle}>
          <div>
            <h3 style={titleStyle}>{title}</h3>
            <p style={subtitleStyle}>{subtitle}</p>
          </div>
          <button type="button" onClick={close} style={closeButtonStyle} aria-label="Close">
            ×
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {workspaces && workspaces.length > 0 && onWorkspaceChange ? (
            <WorkspaceSelector
              workspaces={workspaces}
              value={workspaceId || null}
              onChange={(id) => onWorkspaceChange(id)}
              placeholder="Select workspace…"
              allowedTypes="ANY"
              allowClear
              disabled={submitting}
              sheetTitle="Target workspace"
            />
          ) : null}
          <div style={searchWrapStyle}>
            <Search size={16} style={searchIconStyle} />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={workspaceId ? 'Search wiki page...' : 'Select a workspace first…'}
              style={searchInputStyle}
              disabled={!workspaceId || submitting}
            />
          </div>

          <div style={resultsWrapStyle}>
            {!workspaceId ? (
              <div style={emptyStateStyle}>Select a workspace to choose a parent page.</div>
            ) : query.trim().length < 2 ? (
              <>
                {visiblePinned.length > 0 ? (
                  <>
                    <div style={recentHeaderStyle}>Root</div>
                    {visiblePinned.map((item) => renderRow(item, `pinned-${item.pageId}`))}
                  </>
                ) : null}
                <div style={recentHeaderStyle}>Recent</div>
                {recentLoading ? (
                  <div style={emptyStateStyle}>Loading recent pages…</div>
                ) : recentError ? (
                  <div style={{ ...emptyStateStyle, color: '#B42318' }}>{recentError}</div>
                ) : recentItems.length === 0 ? (
                  <div style={emptyStateStyle}>No recent pages yet. Type to search.</div>
                ) : (
                  recentItems.map((item) => renderRow(item, `recent-${item.pageId}`))
                )}
              </>
            ) : loading ? (
              <div style={emptyStateStyle}>Searching…</div>
            ) : error ? (
              <div style={{ ...emptyStateStyle, color: '#B42318' }}>{error}</div>
            ) : data.length === 0 ? (
              <div style={emptyStateStyle}>No pages found.</div>
            ) : (
              data.map((item) => renderRow(item, `search-${item.pageId}`))
            )}
          </div>

          <div style={footerStyle}>
            <button type="button" onClick={close} style={ghostButtonStyle} disabled={submitting}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirm()}
              disabled={!workspaceId || !selected || submitting}
              style={{
                ...primaryButtonStyle,
                opacity: !workspaceId || !selected || submitting ? 0.6 : 1,
                cursor: !workspaceId || !selected || submitting ? 'not-allowed' : 'pointer',
              }}
            >
              {submitting ? 'Saving…' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(16, 24, 40, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1200,
  padding: 16,
};

const modalStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: 720,
  background: '#FFFFFF',
  borderRadius: 12,
  boxShadow: '0 18px 48px rgba(16, 24, 40, 0.18)',
  padding: 24,
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 12,
};

const titleStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 18,
  fontWeight: 600,
  color: '#101828',
};

const subtitleStyle: React.CSSProperties = {
  margin: '6px 0 0',
  fontSize: 13,
  color: '#667085',
};

const closeButtonStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  color: '#667085',
  fontSize: 24,
  lineHeight: 1,
  cursor: 'pointer',
  padding: 0,
};

const searchWrapStyle: React.CSSProperties = {
  position: 'relative',
};

const searchIconStyle: React.CSSProperties = {
  position: 'absolute',
  left: 12,
  top: '50%',
  transform: 'translateY(-50%)',
  color: '#667085',
};

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  height: 38,
  padding: '0 12px 0 38px',
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
  boxSizing: 'border-box',
};

const resultsWrapStyle: React.CSSProperties = {
  maxHeight: 320,
  overflowY: 'auto',
  border: '1px solid #EAECF0',
  borderRadius: 10,
};

const recentHeaderStyle: React.CSSProperties = {
  padding: '10px 14px',
  borderBottom: '1px solid #EAECF0',
  fontSize: 11,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  background: '#FCFCFD',
};

const emptyStateStyle: React.CSSProperties = {
  padding: '16px 14px',
  fontSize: 13,
  color: '#667085',
};

const resultRowStyle: React.CSSProperties = {
  width: '100%',
  padding: '12px 14px',
  border: 'none',
  borderBottom: '1px solid #EAECF0',
  background: '#FFFFFF',
  display: 'flex',
  alignItems: 'flex-start',
  gap: 10,
  cursor: 'pointer',
  textAlign: 'left',
};

const selectedResultRowStyle: React.CSSProperties = {
  background: '#F9FAFB',
};

const resultIconStyle: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#FFFFFF',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const resultTitleStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  color: '#101828',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const resultMetaStyle: React.CSSProperties = {
  display: 'block',
  marginTop: 4,
  fontSize: 12,
  color: '#667085',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const footerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
};

const ghostButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  border: '1px solid #D0D5DD',
  background: '#FFFFFF',
  color: '#344054',
  borderRadius: 8,
  padding: '8px 12px',
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
};

const primaryButtonStyle: React.CSSProperties = {
  border: 'none',
  background: '#111827',
  color: '#FFFFFF',
  borderRadius: 8,
  padding: '9px 14px',
  fontSize: 13,
  fontWeight: 600,
};
