import { useEffect, useMemo, useRef, useState } from 'react';
import { FolderClock, FolderCode, FolderDot, FolderGit2, FolderRoot, Folders, X } from 'lucide-react';

export type WorkspaceSelectorAllowedTypes = 'PORTFOLIO' | 'DEVELOPMENT' | 'ANY';

export type WorkspaceSelectorOption = {
  id: string;
  name: string;
  slug: string;
  type: string;
};

type WorkspaceSelectorProps = {
  workspaces: WorkspaceSelectorOption[];
  value: string | null | undefined;
  onChange: (workspaceId: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  maxResults?: number;
  allowedTypes?: WorkspaceSelectorAllowedTypes;
};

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
  maxResults = 8,
  allowedTypes = 'ANY',
}: WorkspaceSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const filteredWorkspacesByType = useMemo(() => {
    if (allowedTypes === 'ANY') return workspaces;
    return workspaces.filter((w) => w.type === allowedTypes);
  }, [workspaces, allowedTypes]);

  const selectedId = typeof value === 'string' ? value : '';
  const selectedWorkspace = filteredWorkspacesByType.find((w) => w.id === selectedId) || null;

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
    const onOutsideClick = (event: MouseEvent) => {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const clearSelection = () => {
    if (disabled || !allowClear) return;
    onChange(null);
    setQuery('');
  };

  const selectWorkspace = (workspaceId: string) => {
    if (disabled) return;
    onChange(workspaceId || null);
    setOpen(false);
    setQuery('');
  };

  const labelFor = (w: WorkspaceSelectorOption) => w.name || w.slug || w.id;

  return (
    <div ref={wrapperRef} style={containerStyle}>
      <div
        style={{
          ...controlStyle,
          ...(disabled ? disabledControlStyle : null),
        }}
        onClick={() => {
          if (disabled) return;
          setOpen((current) => !current);
        }}
      >
        <div style={singleValueWrapStyle}>
          <span style={iconTileStyle}>{selectedWorkspace ? getWorkspaceTypeIcon(selectedWorkspace.type, 14) : <Folders size={14} />}</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ ...valueTextStyle, color: selectedWorkspace ? '#344054' : '#98A2B3' }}>
              {selectedWorkspace ? labelFor(selectedWorkspace) : placeholder}
            </div>
            {selectedWorkspace ? (
              <div style={secondaryTextStyle}>{selectedWorkspace.slug}</div>
            ) : null}
          </div>
        </div>

        {allowClear && !disabled && selectedWorkspace ? (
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

      {open && !disabled && (
        <div style={dropdownStyle}>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by key or name..."
            style={searchStyle}
            autoFocus
          />
          <div style={listStyle}>
            {filtered.map((w) => {
              const selected = w.id === selectedId;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => selectWorkspace(w.id)}
                  style={{
                    ...itemStyle,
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
        </div>
      )}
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
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#FFFFFF',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  cursor: 'pointer',
};

const disabledControlStyle: React.CSSProperties = {
  opacity: 0.6,
  cursor: 'not-allowed',
  background: '#F9FAFB',
};

const singleValueWrapStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
  flex: 1,
};

const iconTileStyle: React.CSSProperties = {
  width: 22,
  height: 22,
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#FFFFFF',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  color: '#344054',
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
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#FFFFFF',
  boxShadow: '0 8px 20px rgba(16, 24, 40, 0.08)',
  zIndex: 20,
};

const searchStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  borderBottom: '1px solid #EAECF0',
  outline: 'none',
  fontSize: 13,
  padding: '10px 12px',
};

const listStyle: React.CSSProperties = {
  maxHeight: 220,
  overflowY: 'auto',
};

const itemStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  border: 'none',
  borderBottom: '1px solid #F2F4F7',
  background: '#FFFFFF',
  cursor: 'pointer',
  padding: '8px 12px',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
};

const selectedItemStyle: React.CSSProperties = {
  background: '#F9FAFB',
};

const itemIconStyle: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#FFFFFF',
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

