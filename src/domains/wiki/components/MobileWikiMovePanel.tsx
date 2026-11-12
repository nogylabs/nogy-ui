import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { FileCode, Search } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import { showToast } from '../../../shared/components/toast';
import { useDebouncedSearch } from '../../search/hooks/useDebouncedSearch';
import { searchWikiPages } from '../api/wiki-attachments-api';
import { fetchWikiBranch, moveWikiPage } from '../api/wiki-api';
import { WIKI_HOME_TITLE } from '../utils/wiki-tree';

type ParentOption = {
  pageId: string;
  title: string;
  subtitle?: string;
};

type Props = {
  pageId: string;
  pageTitle: string;
  currentWorkspaceId: string;
  workspaces: WorkspaceSelectorOption[];
  onCancel: () => void;
  onMoved: (targetWorkspaceId: string, pageId: string) => void;
  /** Grow the parent ResponsiveSheet when parent search is expanded. */
  onParentSearchExpandChange?: (expanded: boolean) => void;
};

export default function MobileWikiMovePanel({
  pageId,
  pageTitle,
  currentWorkspaceId,
  workspaces,
  onCancel,
  onMoved,
  onParentSearchExpandChange,
}: Props) {
  const [workspaceId, setWorkspaceId] = useState(currentWorkspaceId);
  const [parentPageId, setParentPageId] = useState<string | null>(null);
  const [selectedTitle, setSelectedTitle] = useState<string | null>(null);
  const [pinned, setPinned] = useState<ParentOption[]>([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);

  const searching = query.trim().length >= 2;

  useEffect(() => {
    onParentSearchExpandChange?.(searching);
    return () => onParentSearchExpandChange?.(false);
  }, [searching, onParentSearchExpandChange]);

  useEffect(() => {
    let cancelled = false;
    setQuery('');
    setParentPageId(null);
    setSelectedTitle(null);
    void fetchWikiBranch(workspaceId, { parentId: 'root', limit: 50 })
      .then((branch) => {
        if (cancelled) return;
        const home = branch.items.find((item) => item.title === WIKI_HOME_TITLE);
        const options = branch.items
          .filter((item) => item.id !== pageId)
          .map((item) => ({
            pageId: item.id,
            title: item.title,
            subtitle: item.title === WIKI_HOME_TITLE ? 'Workspace root' : undefined,
          }));
        setPinned(options);
        if (home && home.id !== pageId) {
          setParentPageId(home.id);
          setSelectedTitle(home.title);
        } else if (options[0]) {
          setParentPageId(options[0].pageId);
          setSelectedTitle(options[0].title);
        }
      })
      .catch(() => {
        if (!cancelled) setPinned([]);
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId, pageId]);

  const searchFn = useCallback(
    async (trimmed: string, signal: AbortSignal): Promise<ParentOption[]> => {
      const items = await searchWikiPages(workspaceId, trimmed, signal);
      return items
        .filter((item) => item.pageId !== pageId)
        .map((item) => ({
          pageId: item.pageId,
          title: item.title,
          subtitle: item.snippet || item.slug,
        }));
    },
    [workspaceId, pageId],
  );

  const { loading, error, data } = useDebouncedSearch<ParentOption[]>(
    query,
    true,
    [],
    searchFn,
    [workspaceId, pageId],
  );

  const listItems = useMemo(() => {
    if (searching) return data;
    return pinned;
  }, [searching, data, pinned]);

  const selectParent = (item: ParentOption) => {
    setParentPageId(item.pageId);
    setSelectedTitle(item.title);
  };

  const submit = async () => {
    if (!parentPageId || busy) return;
    setBusy(true);
    try {
      const page = await moveWikiPage(pageId, {
        targetWorkspaceId: workspaceId,
        parentPageId,
      });
      showToast({ variant: 'green', message: `Moved “${pageTitle}”` });
      onMoved(workspaceId, page.id);
    } catch (error) {
      showToast({ variant: 'red', message: error instanceof Error ? error.message : 'Move failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={sheetPanelStyle}>
      <div style={sheetRowStyle}>
        <div style={hintStyle}>Choose destination workspace and parent page for “{pageTitle}”.</div>
      </div>

      <div style={sheetFieldRowStyle}>
        <div style={labelStyle}>Workspace</div>
        <WorkspaceSelector
          workspaces={workspaces}
          value={workspaceId}
          onChange={(id) => {
            if (id) setWorkspaceId(id);
          }}
          placeholder="Select workspace…"
          allowedTypes="ANY"
          disabled={busy}
          presentation="sheet"
          sheetTitle="Target workspace"
        />
      </div>

      <div style={sheetFieldRowStyle}>
        <div style={labelStyle}>Parent page</div>
        {selectedTitle ? (
          <div style={selectedChipStyle}>Selected: {selectedTitle}</div>
        ) : (
          <div style={mutedStyle}>Select a parent page</div>
        )}
        <div style={searchWrapStyle}>
          <Search size={16} style={searchIconStyle} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search wiki page by name…"
            aria-label="Search parent page"
            style={searchInputStyle}
            disabled={busy}
          />
        </div>
        <div
          style={{
            ...resultsWrapStyle,
            maxHeight: searching ? 'min(55vh, 360px)' : 168,
          }}
        >
          {!searching ? <div style={sectionHeaderStyle}>Suggested</div> : null}
          {searching && loading ? <div style={emptyStateStyle}>Searching…</div> : null}
          {searching && error ? <div style={{ ...emptyStateStyle, color: '#B42318' }}>{error}</div> : null}
          {searching && !loading && !error && listItems.length === 0 ? (
            <div style={emptyStateStyle}>No pages found.</div>
          ) : null}
          {!searching && listItems.length === 0 ? (
            <div style={emptyStateStyle}>No parent pages available.</div>
          ) : null}
          {listItems.map((item) => (
            <button
              key={item.pageId}
              type="button"
              onClick={() => selectParent(item)}
              style={{
                ...resultRowStyle,
                ...(parentPageId === item.pageId ? selectedResultRowStyle : null),
              }}
              disabled={busy}
            >
              <span style={resultIconStyle}>
                <FileCode size={15} color="#667085" />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={resultTitleStyle}>{item.title}</span>
                {item.subtitle ? <span style={resultMetaStyle}>{item.subtitle}</span> : null}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div role="separator" aria-hidden style={sheetSeparatorStyle} />

      <div style={sheetActionsRowStyle}>
        <ActionButton
          text="Back"
          color="gray"
          size="md"
          onClick={onCancel}
          enabled={!busy}
          style={{ flex: 1 }}
        />
        <ActionButton
          text={busy ? 'Moving…' : 'Move'}
          color="black"
          size="md"
          onClick={() => void submit()}
          enabled={Boolean(parentPageId) && !busy}
          style={{ flex: 1 }}
        />
      </div>
    </div>
  );
}

const sheetPanelStyle: CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  overflow: 'hidden',
};

const sheetRowStyle: CSSProperties = { padding: '10px 12px' };

const sheetFieldRowStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  minWidth: 0,
  padding: '10px 12px',
};

const sheetSeparatorStyle: CSSProperties = {
  height: 1,
  background: '#E8ECF0',
  margin: '4px 12px',
  flexShrink: 0,
};

const sheetActionsRowStyle: CSSProperties = {
  display: 'flex',
  gap: 8,
  padding: '10px 12px',
};

const labelStyle: CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#475467',
};

const hintStyle: CSSProperties = {
  fontSize: 12,
  color: '#667085',
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: '8px 10px',
};

const mutedStyle: CSSProperties = { fontSize: 12, color: '#98A2B3' };

const selectedChipStyle: CSSProperties = {
  fontSize: 12,
  color: '#344054',
  background: '#F2F4F7',
  borderRadius: 8,
  padding: '6px 10px',
};

const searchWrapStyle: CSSProperties = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
};

const searchIconStyle: CSSProperties = {
  position: 'absolute',
  left: 10,
  color: '#98A2B3',
  pointerEvents: 'none',
};

const searchInputStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  height: 40,
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  padding: '0 12px 0 34px',
  fontSize: 14,
};

const resultsWrapStyle: CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  overflowY: 'auto',
  background: '#FFFFFF',
};

const sectionHeaderStyle: CSSProperties = {
  padding: '8px 10px 4px',
  fontSize: 11,
  fontWeight: 600,
  color: '#98A2B3',
  textTransform: 'uppercase',
  letterSpacing: 0.4,
};

const emptyStateStyle: CSSProperties = {
  padding: '16px 12px',
  fontSize: 13,
  color: '#667085',
  textAlign: 'center',
};

const resultRowStyle: CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'flex-start',
  gap: 10,
  padding: '10px 12px',
  border: 'none',
  borderBottom: '1px solid #F2F4F7',
  background: 'transparent',
  textAlign: 'left',
  cursor: 'pointer',
};

const selectedResultRowStyle: CSSProperties = {
  background: '#F9FAFB',
};

const resultIconStyle: CSSProperties = {
  width: 24,
  height: 24,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const resultTitleStyle: CSSProperties = {
  display: 'block',
  fontSize: 14,
  fontWeight: 600,
  color: '#101828',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const resultMetaStyle: CSSProperties = {
  display: 'block',
  marginTop: 2,
  fontSize: 12,
  color: '#667085',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
