import { useEffect, useMemo, useRef, useState } from 'react';
import { FolderClock, FolderCode, FolderDot, FolderGit2, FolderRoot, Folders, X } from 'lucide-react';
import ResponsiveSheet from './ResponsiveSheet';

export type WorkspaceSelectorAllowedTypes = 'PORTFOLIO' | 'DEVELOPMENT' | 'ANY';

export type WorkspaceSelectorOption = {
  canonicalPath?: string;
  id: string;
  name: string;
  slug: string;
  type: string;
};

type WorkspaceSelectorPropsSingle = {
  workspaces: WorkspaceSelectorOption[];
  value: string | null | undefined;
  onChange: (workspaceId: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  multiple?: false;
  maxResults?: number;
  allowedTypes?: WorkspaceSelectorAllowedTypes;
  presentation?: 'dropdown' | 'sheet';
  sheetTitle?: string;
  /** Sheet: top row that clears selection (e.g. All spaces) — NG-726-P20. */
  allOptionLabel?: string | null;
  /**
   * Dropdown list grows with option count up to this many rows visible without scroll
   * (NG-775-P5.a link modal: ≥5). Default 5.
   */
  minVisibleOptions?: number;
};

type WorkspaceSelectorPropsMulti = {
  workspaces: WorkspaceSelectorOption[];
  value: string[] | null | undefined;
  onChange: (workspaceIds: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  multiple: true;
  maxResults?: number;
  allowedTypes?: WorkspaceSelectorAllowedTypes;
  presentation?: 'dropdown' | 'sheet';
  sheetTitle?: string;
  allOptionLabel?: string | null;
  minVisibleOptions?: number;
};

type WorkspaceSelectorProps = WorkspaceSelectorPropsSingle | WorkspaceSelectorPropsMulti;

function getWorkspaceTypeIcon(type: string, size = 16) {
  switch (type) {
    case 'DEVELOPMENT':
      return <FolderCode size={size} />;
    case 'PROGRAM':
      return <FolderGit2 size={size} />;
    case 'PORTFOLIO':
      return <FolderRoot size={size} />;
    case 'CUSTOM':
      return <FolderDot size={size} />;
    case 'SERVICE_DESK':
      return <FolderClock size={size} />;
    default:
      return <Folders size={size} />;
  }
}

export default function WorkspaceSelector({
  workspaces,
  value,
  onChange,
  placeholder = 'Select workspace...',
  disabled = false,
  allowClear = true,
  multiple = false,
  maxResults = 8,
  allowedTypes = 'ANY',
  presentation = 'dropdown',
  sheetTitle = 'Select workspace',
  allOptionLabel = null,
  minVisibleOptions = 5,
}: WorkspaceSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const filteredWorkspacesByType = useMemo(() => {
    if (allowedTypes === 'ANY') return workspaces;
    return workspaces.filter((w) => w.type === allowedTypes);
  }, [workspaces, allowedTypes]);

  const selectedIds = useMemo(() => (multiple ? (Array.isArray(value) ? value : []) : []), [multiple, value]);
  const selectedSingleId = !multiple && typeof value === 'string' ? value : '';
  const selectedSingleWorkspace = !multiple ? filteredWorkspacesByType.find((w) => w.id === selectedSingleId) || null : null;
  const selectedWorkspaces = multiple ? filteredWorkspacesByType.filter((w) => selectedIds.includes(w.id)) : [];

  const filtered = useMemo(() => {
    if (!query.trim()) return filteredWorkspacesByType.slice(0, maxResults);
    const normalized = query.trim().toLowerCase();
    return filteredWorkspacesByType
      .filter((w) => {
        const name = (w.name || '').toLowerCase();
        const slug = (w.slug || '').toLowerCase();
        return name.includes(normalized) || slug.includes(normalized);
      })
      .slice(0, maxResults);
  }, [filteredWorkspacesByType, query, maxResults]);

  useEffect(() => {
    if (presentation === 'sheet') return;
    const onOutsideClick = (event: MouseEvent) => {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, [presentation]);

  const clearSelection = () => {
    if (disabled || !allowClear) return;
    if (multiple) (onChange as WorkspaceSelectorPropsMulti['onChange'])([]);
    else (onChange as WorkspaceSelectorPropsSingle['onChange'])(null);
    setQuery('');
    if (!multiple) setOpen(false);
  };

  const toggleMultiWorkspace = (workspaceId: string) => {
    if (disabled) return;
    const current = Array.isArray(value) ? value : [];
    const next = current.includes(workspaceId)
      ? current.filter((id) => id !== workspaceId)
      : [...current, workspaceId];
    (onChange as WorkspaceSelectorPropsMulti['onChange'])(next);
  };

  const selectSingleWorkspace = (workspaceId: string) => {
    if (disabled) return;
    (onChange as WorkspaceSelectorPropsSingle['onChange'])(workspaceId || null);
    setOpen(false);
    setQuery('');
  };

  const labelFor = (w: WorkspaceSelectorOption) => w.name || w.slug || w.id;

  const selectAllSpaces = () => {
    if (disabled) return;
    if (multiple) (onChange as WorkspaceSelectorPropsMulti['onChange'])([]);
    else (onChange as WorkspaceSelectorPropsSingle['onChange'])(null);
    setQuery('');
    setOpen(false);
  };

  // Two-line option rows (~name+slug); grow with list, show up to minVisibleOptions without scroll.
  const OPTION_ROW_PX = 56;
  const visibleRowCount = Math.min(
    Math.max(filtered.length + (allOptionLabel && !multiple && !query.trim() ? 1 : 0), 1),
    Math.max(minVisibleOptions, 1),
  );
  const dynamicListStyle: React.CSSProperties =
    presentation === 'sheet'
      ? sheetListStyle
      : {
          ...listStyle,
          maxHeight: visibleRowCount * OPTION_ROW_PX,
        };

  const optionsContent = (
    <>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search by key or name..."
        style={presentation === 'sheet' ? sheetSearchStyle : searchStyle}
        autoFocus
      />
      <div style={dynamicListStyle}>
        {allOptionLabel && !multiple && !query.trim() ? (
          <button
            type="button"
            onClick={selectAllSpaces}
            style={{
              ...itemStyle,
              ...(presentation === 'sheet' ? sheetItemStyle : null),
              ...(!selectedSingleId ? selectedItemStyle : null),
            }}
          >
            <span style={itemIconStyle}>
              <Folders size={16} />
            </span>
            <div style={itemTextWrapStyle}>
              <span style={{ fontSize: 13, color: '#111827', fontWeight: 600 }}>{allOptionLabel}</span>
              <span style={{ fontSize: 12, color: '#667085' }}>Clear workspace filter</span>
            </div>
          </button>
        ) : null}
        {filtered.map((w) => {
          const selected = multiple ? selectedIds.includes(w.id) : w.id === selectedSingleId;
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => (multiple ? toggleMultiWorkspace(w.id) : selectSingleWorkspace(w.id))}
              style={{
                ...itemStyle,
                ...(presentation === 'sheet' ? sheetItemStyle : null),
                ...(selected ? selectedItemStyle : null),
              }}
            >
              <span style={itemIconStyle}>{getWorkspaceTypeIcon(w.type, 16)}</span>
              <div style={itemTextWrapStyle}>
                <span style={{ fontSize: 13, color: '#111827', fontWeight: 600 }}>{w.name}</span>
                <span style={{ fontSize: 12, color: '#667085', fontFamily: 'monospace' }}>{w.slug}</span>
              </div>
            </button>
          );
        })}
        {filtered.length === 0 ? <div style={emptyStyle}>No workspaces found</div> : null}
      </div>
    </>
  );

  return (
    <div ref={wrapperRef} style={containerStyle}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="dialog"
        aria-expanded={open}
        style={{
          ...controlStyle,
          ...(disabled ? disabledControlStyle : null),
        }}
        onClick={() => {
          if (disabled) return;
          setOpen((current) => !current);
        }}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setOpen((current) => !current);
          }
          if (event.key === 'Escape') setOpen(false);
        }}
      >
        {!multiple ? (
          <div style={singleValueWrapStyle}>
            <span style={iconTileStyle}>
              {selectedSingleWorkspace ? getWorkspaceTypeIcon(selectedSingleWorkspace.type, 14) : <Folders size={14} />}
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ ...valueTextStyle, color: selectedSingleWorkspace ? '#344054' : '#98A2B3' }}>
                {selectedSingleWorkspace ? labelFor(selectedSingleWorkspace) : placeholder}
              </div>
              {selectedSingleWorkspace ? <div style={secondaryTextStyle}>{selectedSingleWorkspace.slug}</div> : null}
            </div>
          </div>
        ) : (
          <div style={chipWrapStyle}>
            {selectedWorkspaces.length > 0 ? (
              selectedWorkspaces.map((w) => (
                <span key={w.id} style={chipStyle}>
                  <span style={chipIconStyle}>{getWorkspaceTypeIcon(w.type, 14)}</span>
                  {labelFor(w)}
                </span>
              ))
            ) : (
              <span style={{ ...valueTextStyle, color: '#98A2B3' }}>{placeholder}</span>
            )}
          </div>
        )}

        {allowClear && !disabled && (multiple ? selectedWorkspaces.length > 0 : Boolean(selectedSingleWorkspace)) ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              clearSelection();
            }}
            style={clearButtonStyle}
            aria-label="Clear selected workspace"
          >
            <X size={14} />
          </button>
        ) : (
          <Folders size={14} style={{ color: '#667085', flexShrink: 0 }} />
        )}
      </div>

      {open && !disabled && presentation === 'dropdown' && (
        <div style={dropdownStyle}>
          {optionsContent}
        </div>
      )}

      {presentation === 'sheet' ? (
        <ResponsiveSheet
          open={open && !disabled}
          onClose={() => {
            setOpen(false);
            setQuery('');
          }}
          title={sheetTitle}
          zIndex={1200}
        >
          {optionsContent}
        </ResponsiveSheet>
      ) : null}
    </div>
  );
}

const containerStyle: React.CSSProperties = {
  position: 'relative',
  width: '100%',
};

const controlStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 38,
  padding: '8px 10px',
  border: '1px solid var(--ng-border, #EAECF0)',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #FFFFFF)',
  color: 'var(--ng-fg, #111827)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  cursor: 'pointer',
};

const disabledControlStyle: React.CSSProperties = {
  opacity: 0.6,
  cursor: 'not-allowed',
  background: 'var(--ng-hover, #F9FAFB)',
};

const singleValueWrapStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
  flex: 1,
};

const chipWrapStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  flexWrap: 'wrap',
  minWidth: 0,
  flex: 1,
};

const chipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  borderRadius: 999,
  border: '1px solid var(--ng-border, #EAECF0)',
  background: 'var(--ng-surface-panel, #FFFFFF)',
  padding: '3px 8px',
  fontSize: 12,
  color: 'var(--ng-fg, #344054)',
  whiteSpace: 'nowrap',
};

const chipIconStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#344054',
};

const iconTileStyle: React.CSSProperties = {
  width: 22,
  height: 22,
  borderRadius: 8,
  border: '1px solid var(--ng-border, #EAECF0)',
  background: 'var(--ng-surface-panel, #FFFFFF)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  color: 'var(--ng-fg, #344054)',
};

const valueTextStyle: React.CSSProperties = {
  fontSize: 13,
  lineHeight: 1.4,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const secondaryTextStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#667085',
  fontFamily: 'monospace',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const clearButtonStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 0,
  cursor: 'pointer',
  color: '#667085',
  display: 'inline-flex',
  alignItems: 'center',
};

const dropdownStyle: React.CSSProperties = {
  position: 'absolute',
  top: 'calc(100% + 4px)',
  left: 0,
  right: 0,
  border: '1px solid var(--ng-border, #EAECF0)',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #FFFFFF)',
  color: 'var(--ng-fg, #111827)',
  boxShadow: '0 8px 20px rgba(16, 24, 40, 0.08)',
  // Above modal field stacks (Create Activity / catalogue create).
  zIndex: 50,
};

const searchStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  borderBottom: '1px solid var(--ng-border, #EAECF0)',
  outline: 'none',
  fontSize: 13,
  padding: '10px 12px',
  background: 'transparent',
  color: 'var(--ng-fg, #111827)',
};

const listStyle: React.CSSProperties = {
  overflowY: 'auto',
};

const sheetSearchStyle: React.CSSProperties = {
  width: 'calc(100% - 32px)',
  margin: 16,
  border: '1px solid var(--ng-border, #D0D5DD)',
  borderRadius: 8,
  outline: 'none',
  fontSize: 16,
  padding: '12px 14px',
  background: 'var(--ng-surface-panel, #fff)',
  color: 'var(--ng-fg, #111827)',
};

const sheetListStyle: React.CSSProperties = {
  overflowY: 'auto',
  padding: '0 16px 16px',
};

const itemStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  border: 'none',
  borderBottom: '1px solid var(--ng-border, #F2F4F7)',
  background: 'var(--ng-surface-panel, #FFFFFF)',
  color: 'var(--ng-fg, #111827)',
  cursor: 'pointer',
  padding: '8px 12px',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
};

const sheetItemStyle: React.CSSProperties = {
  minHeight: 52,
  border: '1px solid var(--ng-border, #EAECF0)',
  borderRadius: 8,
  marginBottom: 8,
};

const selectedItemStyle: React.CSSProperties = {
  background: 'var(--ng-hover, #F9FAFB)',
};

const itemIconStyle: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 8,
  border: '1px solid var(--ng-border, #EAECF0)',
  background: 'var(--ng-surface-panel, #FFFFFF)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#344054',
  flex: '0 0 auto',
};

const itemTextWrapStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  minWidth: 0,
};

const emptyStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#667085',
  padding: '12px',
  textAlign: 'center',
};

