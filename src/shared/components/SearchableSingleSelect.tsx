import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, TriangleAlert, X } from 'lucide-react';

export type SearchableSingleSelectSharedUsage = {
  resourceLabel: string;
  count: number;
  usedByLabel: string;
};

export type SearchableSingleSelectOption = {
  id: string;
  label: string;
  secondary?: string;
  leading?: ReactNode;
  /** Shown when count > 1 (shared across parents). */
  sharedUsage?: SearchableSingleSelectSharedUsage;
};

type Props = {
  options: SearchableSingleSelectOption[];
  value: string | null;
  onChange: (id: string | null) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  maxResults?: number;
  emptyLabel?: string;
};

type MenuPos = { top: number; left: number; width: number; maxHeight: number };

export function sharedUsageIfShared(
  resourceLabel: string,
  count: number,
  usedByLabel: string
): SearchableSingleSelectSharedUsage | undefined {
  if (!count || count <= 1) return undefined;
  return { resourceLabel, count, usedByLabel };
}

function SharedUsageHint({ usage }: { usage: SearchableSingleSelectSharedUsage }) {
  return (
    <span style={sharedHintStyle}>
      <TriangleAlert size={12} color="#F79009" strokeWidth={2.25} style={{ flexShrink: 0, marginTop: 1 }} />
      <span>
        {usage.resourceLabel} is used by ({usage.count}) {usage.usedByLabel}
      </span>
    </span>
  );
}

function OptionLabel({ option }: { option: SearchableSingleSelectOption }) {
  const shared =
    option.sharedUsage && option.sharedUsage.count > 1 ? option.sharedUsage : undefined;
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, textAlign: 'left' }}>
      {option.leading}
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{option.label}</span>
        {option.secondary ? <span style={{ fontSize: 12, color: '#667085' }}>{option.secondary}</span> : null}
        {shared ? <SharedUsageHint usage={shared} /> : null}
      </span>
    </span>
  );
}

export default function SearchableSingleSelect({
  options,
  value,
  onChange,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  disabled = false,
  allowClear = true,
  maxResults = 50,
  emptyLabel = 'No matches',
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo(
    () => options.find((o) => o.id === value) || null,
    [options, value]
  );
  const unknownValue = Boolean(value && !selected);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? options
      : options.filter((o) => {
          const label = (o.label || '').toLowerCase();
          const secondary = (o.secondary || '').toLowerCase();
          return label.includes(q) || secondary.includes(q);
        });
    return list.slice(0, maxResults);
  }, [options, query, maxResults]);

  const updateMenuPos = () => {
    const el = wrapperRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 4;
    const spaceBelow = window.innerHeight - rect.bottom - gap - 8;
    const spaceAbove = rect.top - gap - 8;
    const preferBelow = spaceBelow >= 180 || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(140, Math.min(320, preferBelow ? spaceBelow : spaceAbove));
    const top = preferBelow ? rect.bottom + gap : Math.max(8, rect.top - gap - maxHeight);
    setMenuPos({
      top,
      left: rect.left,
      width: Math.max(rect.width, 200),
      maxHeight,
    });
  };

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null);
      return;
    }
    updateMenuPos();
    const onReposition = () => updateMenuPos();
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: MouseEvent) => {
      const t = event.target as Node;
      if (wrapperRef.current?.contains(t)) return;
      if (menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const selectedShared =
    selected?.sharedUsage && selected.sharedUsage.count > 1 ? selected.sharedUsage : undefined;

  const closedLabel: ReactNode = selected ? (
    <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
      {selected.leading}
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ color: '#111827', fontWeight: 500, fontSize: 14 }}>{selected.label}</span>
        {selectedShared ? <SharedUsageHint usage={selectedShared} /> : null}
      </span>
    </span>
  ) : unknownValue ? (
    <span style={{ color: '#111827', fontWeight: 500, fontSize: 14 }}>{value}</span>
  ) : (
    <span style={{ color: '#98A2B3', fontSize: 14 }}>{placeholder}</span>
  );

  const menu =
    open && menuPos
      ? createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
              display: 'flex',
              flexDirection: 'column',
              background: 'var(--ng-surface-panel, #fff)',
              border: '1px solid #EAECF0',
              borderRadius: 8,
              boxShadow: '0 8px 24px rgba(16, 24, 40, 0.12)',
              overflow: 'hidden',
              zIndex: 10050,
            }}
          >
            <div style={searchRowStyle}>
              <Search size={14} color="#667085" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                style={searchInputStyle}
                autoFocus
              />
            </div>
            <div style={{ ...listStyle, maxHeight: menuPos.maxHeight - 48 }} role="listbox">
              {filtered.map((o) => {
                const isSelected = o.id === value;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(o.id);
                      setOpen(false);
                      setQuery('');
                    }}
                    style={{
                      ...itemStyle,
                      ...(isSelected ? selectedItemStyle : null),
                    }}
                  >
                    <OptionLabel option={o} />
                  </button>
                );
              })}
              {filtered.length === 0 ? <div style={emptyStyle}>{emptyLabel}</div> : null}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={wrapperRef} style={containerStyle}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={open}
        style={{
          ...controlStyle,
          ...(disabled ? disabledControlStyle : null),
          ...(selectedShared ? { alignItems: 'flex-start', minHeight: 52 } : null),
        }}
        onClick={() => {
          if (disabled) return;
          setOpen((v) => !v);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen((v) => !v);
          }
          if (e.key === 'Escape') setOpen(false);
        }}
      >
        <span style={{ flex: 1, minWidth: 0 }}>{closedLabel}</span>
        {allowClear && (selected || unknownValue) && !disabled ? (
          <button
            type="button"
            aria-label="Clear"
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
              setQuery('');
            }}
            style={clearBtnStyle}
          >
            <X size={14} />
          </button>
        ) : null}
        <ChevronDown size={16} color="#667085" style={{ marginTop: selectedShared ? 4 : 0 }} />
      </div>
      {menu}
    </div>
  );
}

const containerStyle: CSSProperties = { position: 'relative', width: '100%' };

const controlStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
  cursor: 'pointer',
  minHeight: 38,
  fontSize: 14,
};

const disabledControlStyle: CSSProperties = {
  opacity: 0.6,
  cursor: 'not-allowed',
};

const clearBtnStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  padding: 2,
  color: '#667085',
};

const searchRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '10px 12px',
  borderBottom: '1px solid #EAECF0',
};

const searchInputStyle: CSSProperties = {
  flex: 1,
  border: 'none',
  outline: 'none',
  fontSize: 13,
  background: 'transparent',
};

const listStyle: CSSProperties = {
  overflowY: 'auto',
  padding: 4,
};

const itemStyle: CSSProperties = {
  display: 'flex',
  width: '100%',
  textAlign: 'left',
  border: 'none',
  background: 'transparent',
  padding: '8px 10px',
  borderRadius: 6,
  cursor: 'pointer',
};

const selectedItemStyle: CSSProperties = {
  background: 'var(--ng-selected, #F2F4F7)',
};

const emptyStyle: CSSProperties = {
  padding: '12px 10px',
  fontSize: 13,
  color: '#98A2B3',
};

const sharedHintStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'flex-start',
  gap: 4,
  fontSize: 11,
  lineHeight: 1.35,
  color: '#667085',
  fontWeight: 400,
};
