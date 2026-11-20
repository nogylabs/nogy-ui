import { useEffect, useMemo, useRef, useState, type CSSProperties, type ComponentType } from 'react';
import * as LucideIcons from 'lucide-react';
import { FolderGit2, Search } from 'lucide-react';
import { fetchGlobalSearch, type GlobalSearchActivityHit } from '../../../search/api/global-search-api';

export type LogTimeActivitySelection = {
  id: string;
  key: string;
  summary: string;
  workspaceId: string;
  activityType?: { key: string; name: string; icon: string | null; color: string | null };
};

type Props = {
  value: LogTimeActivitySelection | null;
  onChange: (value: LogTimeActivitySelection | null) => void;
  disabled?: boolean;
  placeholder?: string;
};

function renderTypeIcon(iconName?: string | null, color?: string | null, size = 14) {
  if (!iconName) return <FolderGit2 size={size} style={{ color: color || '#667085' }} />;
  const IconComponent = (LucideIcons as Record<string, unknown>)[iconName] as
    | ComponentType<{ size?: number; style?: CSSProperties }>
    | undefined;
  if (!IconComponent) return <FolderGit2 size={size} style={{ color: color || '#667085' }} />;
  return <IconComponent size={size} style={{ color: color || '#667085' }} />;
}

function hitToSelection(hit: GlobalSearchActivityHit): LogTimeActivitySelection {
  return {
    id: hit.id,
    key: hit.key,
    summary: hit.summary,
    workspaceId: hit.workspace.id,
    activityType: hit.activityType,
  };
}

export default function LogTimeActivityPicker({
  value,
  onChange,
  disabled = false,
  placeholder = 'Search activities…',
}: Props) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<GlobalSearchActivityHit[]>([]);

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  const trimmed = query.trim();
  const canSearch = trimmed.length === 0 || trimmed.length >= 2;

  useEffect(() => {
    if (!open || disabled || !canSearch) return;
    let cancelled = false;
    setLoading(true);
    fetchGlobalSearch(trimmed)
      .then((data) => {
        if (cancelled) return;
        setItems(data.activities.slice(0, 12));
      })
      .catch(() => {
        if (cancelled) return;
        setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, trimmed, disabled, canSearch]);

  const hint = useMemo(() => {
    if (trimmed.length === 1) return 'Type at least 2 characters to search';
    if (loading) return 'Searching…';
    if (!items.length && canSearch) return 'No activities found';
    return null;
  }, [trimmed, loading, items.length, canSearch]);

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          minHeight: 40,
          padding: '8px 10px',
          textAlign: 'left',
          border: '1px solid #D0D5DD',
          borderRadius: 8,
          background: '#fff',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.7 : 1,
          fontSize: 13,
        }}
      >
        {value ? (
          <>
            {renderTypeIcon(value.activityType?.icon, value.activityType?.color)}
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              <b>{value.key}</b> — {value.summary}
            </span>
          </>
        ) : (
          <span style={{ color: '#98A2B3' }}>{placeholder}</span>
        )}
      </button>

      {open && !disabled && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 'calc(100% + 4px)',
            zIndex: 50,
            background: '#fff',
            border: '1px solid #EAECF0',
            borderRadius: 10,
            boxShadow: '0 12px 32px rgba(0,0,0,0.12)',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderBottom: '1px solid #EAECF0' }}>
            <Search size={14} color="#667085" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by key or summary…"
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                fontSize: 13,
              }}
            />
          </div>
          {hint && (
            <p style={{ margin: 0, padding: '12px 10px', fontSize: 12, color: '#667085' }}>{hint}</p>
          )}
          {!hint && (
            <ul style={{ listStyle: 'none', margin: 0, padding: 4, maxHeight: 260, overflow: 'auto' }}>
              {items.map((hit) => (
                <li key={hit.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(hitToSelection(hit));
                      setOpen(false);
                      setQuery('');
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: '10px 8px',
                      border: 'none',
                      background: value?.id === hit.id ? '#F2F4F7' : 'transparent',
                      borderRadius: 8,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ marginTop: 2 }}>
                      {renderTypeIcon(hit.activityType.icon, hit.activityType.color)}
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#2563EB' }}>{hit.key}</span>
                      <span style={{ display: 'block', fontSize: 12, color: '#344054', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {hit.summary}
                      </span>
                      <span style={{ display: 'block', fontSize: 10, color: '#667085', marginTop: 2 }}>{hit.workspace.name}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}