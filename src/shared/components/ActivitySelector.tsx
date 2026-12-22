import { activityHref } from '../routing/readable-path';
import { useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as LucideIcons from 'lucide-react';
import { FolderGit2, Search, X } from 'lucide-react';

type ActivityType = { key: string; name: string; icon?: string | null; color?: string | null };
export type ActivitySelectorItem = {
  canonicalPath?: string;
  id: string;
  key: string;
  summary: string;
  activityType?: ActivityType;
};

type ActivitySelectorProps = {
  activityId: string;
  value: ActivitySelectorItem | null;
  onChange: (value: ActivitySelectorItem | null) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  maxResults?: number;
  /** Workspace for navigating to the selected activity when openSelectedOnClick. */
  workspaceId?: string | null;
  /**
   * When a value is set, clicking the control opens that activity instead of the picker.
   * Clear (X) still removes the parent so the empty control can open the picker.
   */
  openSelectedOnClick?: boolean;
  /** When set with openSelectedOnClick, used instead of full-page navigation (NGDEV-462 panel). */
  onOpenSelected?: (item: ActivitySelectorItem) => void;
};

function renderIcon(iconName?: string | null, color?: string | null, size = 14) {
  if (!iconName) return <FolderGit2 size={size} style={{ color: '#667085' }} />;
  const IconComponent = (LucideIcons as any)[iconName];
  if (!IconComponent) return <FolderGit2 size={size} style={{ color: '#667085' }} />;
  return <IconComponent size={size} style={{ color: color || '#667085' }} />;
}

function resolveWorkspaceId(explicit?: string | null): string | null {
  if (explicit) return explicit;
  const m = window.location.pathname.match(/\/workspaces\/([^/]+)/);
  return m?.[1] || null;
}

export default function ActivitySelector({
  activityId,
  value,
  onChange,
  placeholder = 'Select activity...',
  disabled = false,
  allowClear = true,
  maxResults = 8,
  workspaceId = null,
  openSelectedOnClick = false,
  onOpenSelected,
}: ActivitySelectorProps) {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
  const token = localStorage.getItem('token');
  const navigate = useNavigate();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<ActivitySelectorItem[]>([]);

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  useEffect(() => {
    if (!open || disabled) return;
    let cancelled = false;
    setLoading(true);
    fetch(`${base}/api/activities/${activityId}/parent-candidates?limit=${maxResults}&q=${encodeURIComponent(query)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        const next = Array.isArray(data?.items) ? data.items : [];
        setItems(next);
      })
      .catch(() => {
        if (cancelled) return;
        setItems([]);
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, query, activityId, base, token, maxResults, disabled]);

  const filtered = useMemo(() => {
    // Backend already filters; this is just a defensive cap.
    return items.slice(0, maxResults);
  }, [items, maxResults]);

  const labelFor = (item: ActivitySelectorItem) => `${item.key} — ${item.summary}`;

  return (
    <div ref={wrapperRef} style={containerStyle}>
      <div
        style={{
          ...controlStyle,
          opacity: disabled ? 0.6 : 1,
          cursor: disabled ? 'not-allowed' : 'pointer',
        }}
        onClick={() => {
          if (disabled) return;
          if (openSelectedOnClick && value) {
            if (onOpenSelected) {
              onOpenSelected(value);
              return;
            }
            const ws = resolveWorkspaceId(workspaceId);
            const keyOrId = value.id;
            if (ws && keyOrId) {
              navigate(activityHref(ws, keyOrId, value.canonicalPath));
              return;
            }
          }
          setOpen((o) => !o);
        }}
      >
        <div style={singleValueWrapStyle}>
          <span style={iconTileStyle}>
            {value?.activityType ? renderIcon(value.activityType.icon, value.activityType.color, 14) : <FolderGit2 size={14} style={{ color: '#667085' }} />}
          </span>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                ...valueTextStyle,
                color: value ? '#344054' : '#98A2B3',
                textDecoration: openSelectedOnClick && value ? 'underline' : undefined,
                textUnderlineOffset: 2,
              }}
              title={openSelectedOnClick && value ? 'Open parent' : undefined}
            >
              {value ? labelFor(value) : placeholder}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {allowClear && value && !disabled ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
                setQuery('');
                setOpen(false);
              }}
              aria-label="Clear selection"
              style={clearButtonStyle}
            >
              <X size={14} />
            </button>
          ) : null}
        </div>
      </div>

      {open && !disabled ? (
        <div style={dropdownStyle}>
          <div style={searchWrapStyle}>
            <Search size={14} style={{ color: '#667085' }} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by key or summary..."
              style={searchInputStyle}
              autoFocus
            />
          </div>
          <div style={listStyle}>
            {loading ? <div style={emptyStyle}>Loading…</div> : null}
            {!loading && filtered.length === 0 ? <div style={emptyStyle}>No activities found</div> : null}
            {!loading &&
              filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onChange(item);
                    setOpen(false);
                  }}
                  style={optionStyle}
                >
                  <span style={iconTileStyle}>{renderIcon(item.activityType?.icon, item.activityType?.color, 14)}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={optionPrimaryStyle}>{labelFor(item)}</div>
                  </div>
                </button>
              ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

const containerStyle: React.CSSProperties = { position: 'relative', width: '100%' };
const controlStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 10,
  width: '100%',
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
  minHeight: 38,
};
const singleValueWrapStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 };
const iconTileStyle: React.CSSProperties = {
  width: 22,
  height: 22,
  borderRadius: 6,
  border: '1px solid #EAECF0',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#F9FAFB',
  flex: '0 0 auto',
};
const valueTextStyle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 500,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};
const clearButtonStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  color: '#667085',
  cursor: 'pointer',
  padding: 2,
  display: 'inline-flex',
};
const dropdownStyle: React.CSSProperties = {
  position: 'absolute',
  top: 'calc(100% + 6px)',
  left: 0,
  right: 0,
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  boxShadow: '0 12px 24px rgba(16, 24, 40, 0.12)',
  zIndex: 50,
  overflow: 'hidden',
};
const searchWrapStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '10px 12px',
  borderBottom: '1px solid #EAECF0',
};
const searchInputStyle: React.CSSProperties = {
  border: 'none',
  outline: 'none',
  fontSize: 13,
  width: '100%',
};
const listStyle: React.CSSProperties = { maxHeight: 260, overflow: 'auto' };
const optionStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  padding: '10px 12px',
  border: 'none',
  background: 'var(--ng-surface-panel, #fff)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
};
const optionPrimaryStyle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 500,
  color: '#111827',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};
const emptyStyle: React.CSSProperties = { padding: '12px 12px', fontSize: 13, color: '#667085' };

