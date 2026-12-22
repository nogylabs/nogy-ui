import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';

export type FilterOptionItem = {
  id: string;
  label: string;
  color?: string | null;
  icon?: string | null;
};

type Props = {
  options: FilterOptionItem[];
  value: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  maxResults?: number;
  /** When set, block selecting more than this many ids (already-selected may still be cleared). */
  maxSelected?: number;
  /** Accessible name for the trigger / listbox. */
  'aria-label'?: string;
  searchPlaceholder?: string;
};

/** Multi-select chip control for Search More fields (NG-740) — StatusTagSelector chrome. */
export default function FilterOptionMultiSelector({
  options,
  value,
  onChange,
  placeholder = 'Any',
  disabled = false,
  allowClear = true,
  maxResults = 40,
  maxSelected,
  'aria-label': ariaLabel,
  searchPlaceholder = 'Search…',
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo(() => options.filter((o) => value.includes(o.id)), [options, value]);

  const filtered = useMemo(() => {
    if (!query.trim()) return options.slice(0, maxResults);
    const needle = query.trim().toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(needle) || o.id.toLowerCase().includes(needle)).slice(0, maxResults);
  }, [options, query, maxResults]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const atMax = typeof maxSelected === 'number' && value.length >= maxSelected;

  const toggle = (id: string) => {
    if (value.includes(id)) onChange(value.filter((x) => x !== id));
    else if (typeof maxSelected === 'number' && value.length >= maxSelected) return;
    else onChange([...value, id]);
  };

  return (
    <div ref={wrapperRef} style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        style={{
          width: '100%',
          minHeight: 42,
          padding: '8px 10px',
          border: '1px solid #D0D5DD',
          borderRadius: 10,
          background: 'var(--ng-surface-panel, #fff)',
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 6,
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          textAlign: 'left',
        }}
      >
        {selected.length === 0 ? (
          <span style={{ fontSize: 13, color: '#98A2B3' }}>{placeholder}</span>
        ) : (
          selected.map((o) => (
            <span
              key={o.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '2px 8px',
                borderRadius: 999,
                background: '#F2F4F7',
                fontSize: 12,
                fontWeight: 600,
                color: '#344054',
              }}
            >
              {o.color ? (
                <span style={{ width: 8, height: 8, borderRadius: 999, background: o.color }} />
              ) : null}
              {o.label}
              {allowClear ? (
                <span
                  role="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(o.id);
                  }}
                  style={{ display: 'inline-flex', cursor: 'pointer' }}
                >
                  <X size={12} />
                </span>
              ) : null}
            </span>
          ))
        )}
      </button>
      {open && !disabled ? (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 50,
            background: 'var(--ng-surface-panel, #fff)',
            border: '1px solid #EAECF0',
            borderRadius: 10,
            boxShadow: '0 10px 25px rgba(0,0,0,0.10)',
            overflow: 'hidden',
          }}
        >
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              border: 'none',
              borderBottom: '1px solid #EAECF0',
              padding: '10px 12px',
              fontSize: 13,
              outline: 'none',
            }}
            autoFocus
          />
          {atMax ? (
            <div style={{ padding: '8px 12px 0', fontSize: 12, color: '#667085' }}>
              Maximum {maxSelected} selected
            </div>
          ) : null}
          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: 12, fontSize: 13, color: '#667085' }}>No matches</div>
            ) : (
              filtered.map((o) => {
                const checked = value.includes(o.id);
                const blocked = atMax && !checked;
                return (
                  <button
                    key={o.id}
                    type="button"
                    disabled={blocked}
                    onClick={() => toggle(o.id)}
                    style={{
                      width: '100%',
                      border: 'none',
                      background: checked ? '#F9FAFB' : '#fff',
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      cursor: blocked ? 'not-allowed' : 'pointer',
                      opacity: blocked ? 0.45 : 1,
                      fontSize: 13,
                      color: '#111827',
                      textAlign: 'left',
                    }}
                  >
                    <input type="checkbox" readOnly checked={checked} disabled={blocked} />
                    {o.color ? (
                      <span style={{ width: 10, height: 10, borderRadius: 999, background: o.color, flexShrink: 0 }} />
                    ) : null}
                    <span>{o.label}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
