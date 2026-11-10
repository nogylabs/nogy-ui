import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Filter, Search, X } from 'lucide-react';
import type {
  SavedFilterListItem,
  SavedFilterQueryV1,
  SavedFilterVisibility,
} from '../lib/savedFiltersApi';

export type SavedFilterSelectorOption = {
  id: string;
  name: string;
  description?: string | null;
  visibility?: SavedFilterVisibility;
  createdAt?: string;
  updatedAt?: string;
  queryJson?: SavedFilterQueryV1;
  /** When true, this filter is owned by the current user (priority in default top-N). */
  owned?: boolean;
};

type Props = {
  filters: SavedFilterSelectorOption[];
  value: string | null | undefined;
  onChange: (savedFilterId: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  /** Empty-query default list size (owned-first, then system). */
  defaultRecentLimit?: number;
  /** Max rows when searching by name. */
  maxSearchResults?: number;
  /**
   * `inline` (default): list expands in document flow so modal overflow does not clip half-rows (NG-739 Ph8.1).
   * `overlay`: absolute dropdown under the control (page surfaces with visible overflow).
   */
  listLayout?: 'inline' | 'overlay';
};

function createdMs(f: SavedFilterSelectorOption): number {
  const raw = f.createdAt || f.updatedAt;
  if (!raw) return 0;
  const t = Date.parse(raw);
  return Number.isFinite(t) ? t : 0;
}

function visibilityLabel(v?: SavedFilterVisibility): string {
  if (v === 'ALL_USERS') return 'All users';
  if (v === 'SHARED') return 'Shared';
  return 'My view';
}

/** Build owned-first then system recent list (NG-739 Ph8 / /home/filters data). */
export function rankSavedFiltersForPicker(
  filters: SavedFilterSelectorOption[],
  limit: number,
): SavedFilterSelectorOption[] {
  const owned = filters
    .filter((f) => f.owned)
    .slice()
    .sort((a, b) => createdMs(b) - createdMs(a));
  const system = filters
    .filter((f) => !f.owned)
    .slice()
    .sort((a, b) => createdMs(b) - createdMs(a));
  const out: SavedFilterSelectorOption[] = [];
  const seen = new Set<string>();
  for (const f of [...owned, ...system]) {
    if (seen.has(f.id)) continue;
    seen.add(f.id);
    out.push(f);
    if (out.length >= limit) break;
  }
  return out;
}

export function savedFiltersFromListResponse(res: {
  owned: SavedFilterListItem[];
  sharedWithMe: SavedFilterListItem[];
  allUsers: SavedFilterListItem[];
}): SavedFilterSelectorOption[] {
  const byId = new Map<string, SavedFilterSelectorOption>();
  for (const f of res.owned || []) {
    byId.set(f.id, {
      id: f.id,
      name: f.name,
      description: f.description,
      visibility: f.visibility,
      createdAt: f.createdAt,
      updatedAt: f.updatedAt,
      queryJson: f.queryJson,
      owned: true,
    });
  }
  for (const f of [...(res.sharedWithMe || []), ...(res.allUsers || [])]) {
    if (byId.has(f.id)) continue;
    byId.set(f.id, {
      id: f.id,
      name: f.name,
      description: f.description,
      visibility: f.visibility,
      createdAt: f.createdAt,
      updatedAt: f.updatedAt,
      queryJson: f.queryJson,
      owned: false,
    });
  }
  return [...byId.values()];
}

/**
 * Searchable saved-filter picker (WorkspaceSelector pattern).
 * Same Filter icon + name search behaviour as `/home/filters` (client filter on list API).
 */
export default function SavedFilterSelector({
  filters,
  value,
  onChange,
  placeholder = 'Select a saved view…',
  disabled = false,
  allowClear = true,
  defaultRecentLimit = 5,
  maxSearchResults = 40,
  listLayout = 'inline',
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const selectedId = typeof value === 'string' ? value : '';
  const selected = filters.find((f) => f.id === selectedId) || null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rankSavedFiltersForPicker(filters, defaultRecentLimit);
    // Same haystack as Filters.tsx (/home/filters).
    return filters
      .filter((f) => {
        const hay = `${f.name} ${f.description || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (Boolean(a.owned) !== Boolean(b.owned)) return a.owned ? -1 : 1;
        return createdMs(b) - createdMs(a);
      })
      .slice(0, maxSearchResults);
  }, [filters, query, defaultRecentLimit, maxSearchResults]);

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
    setOpen(false);
  };

  const selectOne = (id: string) => {
    if (disabled) return;
    onChange(id || null);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={wrapperRef} style={containerStyle}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Saved filter"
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
        <div style={singleValueWrapStyle}>
          <span style={iconTileStyle}>
            <Filter size={14} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ ...valueTextStyle, color: selected ? '#344054' : '#98A2B3' }}>
              {selected ? selected.name : placeholder}
            </div>
            {selected ? (
              <div style={secondaryTextStyle}>
                {visibilityLabel(selected.visibility)}
                {selected.owned ? ' · yours' : ''}
              </div>
            ) : null}
          </div>
        </div>

        {allowClear && !disabled && selected ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              clearSelection();
            }}
            style={clearButtonStyle}
            aria-label="Clear selected saved filter"
          >
            <X size={14} />
          </button>
        ) : (
          <Filter size={14} style={{ color: '#667085', flexShrink: 0 }} />
        )}
      </div>

      {open && !disabled ? (
        <div
          style={listLayout === 'inline' ? inlinePanelStyle : overlayPanelStyle}
          role="listbox"
        >
          <div style={searchWrapStyle}>
            <Search size={14} style={{ color: '#667085', flexShrink: 0 }} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search saved views…"
              style={searchInputStyle}
              autoFocus
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          <div style={listStyle}>
            {filtered.map((f) => {
              const isSelected = f.id === selectedId;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => selectOne(f.id)}
                  style={{
                    ...itemStyle,
                    ...(isSelected ? selectedItemStyle : null),
                  }}
                >
                  <span style={itemIconStyle}>
                    <Filter size={16} />
                  </span>
                  <div style={itemTextWrapStyle}>
                    <span style={{ fontSize: 13, color: '#111827', fontWeight: 600 }}>{f.name}</span>
                    <span style={{ fontSize: 12, color: '#667085', lineHeight: 1.35 }}>
                      {visibilityLabel(f.visibility)}
                      {f.owned ? ' · yours' : ''}
                      {f.description ? ` · ${f.description}` : ''}
                    </span>
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 ? (
              <div style={emptyStyle}>
                {query.trim() ? 'No saved views found' : 'No saved views yet'}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

const containerStyle: CSSProperties = {
  position: 'relative',
  width: '100%',
};

const controlStyle: CSSProperties = {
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

const disabledControlStyle: CSSProperties = {
  opacity: 0.6,
  cursor: 'not-allowed',
  background: 'var(--ng-hover, #F9FAFB)',
};

const singleValueWrapStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
  flex: 1,
};

const iconTileStyle: CSSProperties = {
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

const valueTextStyle: CSSProperties = {
  fontSize: 13,
  lineHeight: 1.4,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const secondaryTextStyle: CSSProperties = {
  fontSize: 11,
  color: '#667085',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const clearButtonStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 0,
  cursor: 'pointer',
  color: '#667085',
  display: 'inline-flex',
  alignItems: 'center',
};

const overlayPanelStyle: CSSProperties = {
  position: 'absolute',
  top: 'calc(100% + 4px)',
  left: 0,
  right: 0,
  border: '1px solid var(--ng-border, #EAECF0)',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #FFFFFF)',
  color: 'var(--ng-fg, #111827)',
  boxShadow: '0 8px 20px rgba(16, 24, 40, 0.08)',
  zIndex: 30,
};

/** In-flow panel — grows the modal so all default rows stay fully readable (Ph8.1). */
const inlinePanelStyle: CSSProperties = {
  position: 'relative',
  marginTop: 8,
  border: '1px solid var(--ng-border, #EAECF0)',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #FFFFFF)',
  color: 'var(--ng-fg, #111827)',
  boxShadow: '0 4px 12px rgba(16, 24, 40, 0.06)',
  zIndex: 1,
};

const searchWrapStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '10px 12px',
  borderBottom: '1px solid var(--ng-border, #EAECF0)',
};

const searchInputStyle: CSSProperties = {
  flex: 1,
  border: 'none',
  outline: 'none',
  fontSize: 13,
  padding: 0,
  background: 'transparent',
};

const listStyle: CSSProperties = {
  maxHeight: 360,
  overflowY: 'auto',
};

const itemStyle: CSSProperties = {
  width: '100%',
  textAlign: 'left',
  border: 'none',
  borderBottom: '1px solid var(--ng-border, #F2F4F7)',
  background: 'var(--ng-surface-panel, #FFFFFF)',
  color: 'var(--ng-fg, #111827)',
  cursor: 'pointer',
  padding: '12px 14px',
  minHeight: 56,
  display: 'flex',
  alignItems: 'center',
  gap: 10,
};

const selectedItemStyle: CSSProperties = {
  background: 'var(--ng-hover, #F9FAFB)',
};

const itemIconStyle: CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 8,
  border: '1px solid var(--ng-border, #EAECF0)',
  background: 'var(--ng-surface-panel, #FFFFFF)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: 'var(--ng-fg, #344054)',
  flex: '0 0 auto',
};

const itemTextWrapStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  minWidth: 0,
};

const emptyStyle: CSSProperties = {
  fontSize: 13,
  color: '#667085',
  padding: '12px',
  textAlign: 'center',
};
