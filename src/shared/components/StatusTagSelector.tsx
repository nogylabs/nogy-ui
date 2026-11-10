import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import StatusLabel from './StatusLabel';

export type StatusTagOption = {
  key: string;
  name: string;
  category: string;
  color?: string | null;
};

type PropsSingle = {
  statuses: StatusTagOption[];
  value: string | null | undefined;
  onChange: (statusKey: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  multiple?: false;
  maxResults?: number;
  /** `inline` grows in-document (mobile Move sheet); `overlay` is absolute. */
  menuLayout?: 'overlay' | 'inline';
  /** Visible status rows when the menu is open (inline Move sheet targets 4). */
  visibleMenuRows?: number;
  onOpenChange?: (open: boolean) => void;
};

type PropsMulti = {
  statuses: StatusTagOption[];
  value: string[] | null | undefined;
  onChange: (statusKeys: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  multiple: true;
  maxResults?: number;
  menuLayout?: 'overlay' | 'inline';
  visibleMenuRows?: number;
  onOpenChange?: (open: boolean) => void;
};

type Props = PropsSingle | PropsMulti;

const STATUS_MENU_ROW_PX = 44;

export default function StatusTagSelector({
  statuses,
  value,
  onChange,
  placeholder = 'Any status',
  disabled = false,
  allowClear = true,
  multiple = false,
  maxResults = 20,
  menuLayout = 'overlay',
  visibleMenuRows = 6,
  onOpenChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const setMenuOpen = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  const selectedKeys = useMemo(() => (multiple ? (Array.isArray(value) ? value : []) : []), [multiple, value]);
  const selectedSingleKey = !multiple && typeof value === 'string' ? value : '';
  const selectedSingle = !multiple ? statuses.find((s) => s.key === selectedSingleKey) || null : null;
  const selected = multiple ? statuses.filter((s) => selectedKeys.includes(s.key)) : [];

  const filtered = useMemo(() => {
    const all = statuses;
    if (!query.trim()) return all.slice(0, maxResults);
    const normalized = query.trim().toLowerCase();
    return all
      .filter((s) => `${s.name} ${s.key}`.toLowerCase().includes(normalized))
      .slice(0, maxResults);
  }, [statuses, query, maxResults]);

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const setSingle = (statusKey: string | null) => {
    (onChange as PropsSingle['onChange'])(statusKey);
    setMenuOpen(false);
    setQuery('');
  };

  const toggleMulti = (statusKey: string) => {
    const current = Array.isArray(value) ? value : [];
    const next = current.includes(statusKey) ? current.filter((k) => k !== statusKey) : [...current, statusKey];
    (onChange as PropsMulti['onChange'])(next);
  };

  const clear = () => {
    if (disabled || !allowClear) return;
    if (multiple) (onChange as PropsMulti['onChange'])([]);
    else (onChange as PropsSingle['onChange'])(null);
    setQuery('');
  };

  const renderChip = (s: StatusTagOption) => (
    <span key={s.key} style={chipStyle}>
      <StatusLabel statusName={s.name} statusCategory={s.category} color={s.color} />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (disabled) return;
          if (multiple) toggleMulti(s.key);
          else setSingle(null);
        }}
        style={chipRemoveStyle}
        aria-label={`Remove ${s.name}`}
      >
        <X size={14} />
      </button>
    </span>
  );

  return (
    <div ref={wrapperRef} style={containerStyle}>
      <div
        style={{
          ...controlStyle,
          ...(disabled ? disabledControlStyle : null),
        }}
        onClick={() => {
          if (disabled) return;
          setMenuOpen(!open);
        }}
      >
        {!multiple ? (
          <div style={singleValueWrapStyle}>
            {selectedSingle ? (
              <StatusLabel statusName={selectedSingle.name} statusCategory={selectedSingle.category} color={selectedSingle.color} />
            ) : (
              <span style={{ ...valueTextStyle, color: '#98A2B3' }}>{placeholder}</span>
            )}
          </div>
        ) : (
          <div style={chipWrapStyle}>
            {selected.length > 0 ? selected.map(renderChip) : <span style={{ ...valueTextStyle, color: '#98A2B3' }}>{placeholder}</span>}
          </div>
        )}

        {allowClear && !disabled && (multiple ? selected.length > 0 : Boolean(selectedSingle)) ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              clear();
            }}
            style={clearButtonStyle}
            aria-label="Clear selected statuses"
          >
            <X size={14} />
          </button>
        ) : (
          <span style={{ width: 14, height: 14 }} />
        )}
      </div>

      {open && !disabled && (
        <div style={menuLayout === 'inline' ? inlineDropdownStyle : dropdownStyle}>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by key or name..."
            style={searchStyle}
            autoFocus
          />
          <div
            style={{
              ...listStyle,
              maxHeight:
                menuLayout === 'inline'
                  ? Math.max(STATUS_MENU_ROW_PX, visibleMenuRows * STATUS_MENU_ROW_PX)
                  : listStyle.maxHeight,
            }}
          >
            {filtered.map((s) => {
              const selectedNow = multiple ? selectedKeys.includes(s.key) : s.key === selectedSingleKey;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => (multiple ? toggleMulti(s.key) : setSingle(s.key))}
                  style={{
                    ...itemStyle,
                    ...(selectedNow ? selectedItemStyle : null),
                  }}
                >
                  <StatusLabel statusName={s.name} statusCategory={s.category} color={s.color} />
                </button>
              );
            })}
            {filtered.length === 0 ? <div style={emptyStyle}>No statuses found</div> : null}
          </div>
        </div>
      )}
    </div>
  );
}

const containerStyle: React.CSSProperties = { position: 'relative', width: '100%' };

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

const disabledControlStyle: React.CSSProperties = { opacity: 0.6, cursor: 'not-allowed', background: '#F9FAFB' };

const valueTextStyle: React.CSSProperties = { fontSize: 13, lineHeight: 1.4 };
const singleValueWrapStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 };
const chipWrapStyle: React.CSSProperties = { display: 'flex', gap: 6, flexWrap: 'wrap', minWidth: 0, flex: 1 };

const chipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  borderRadius: 999,
  background: '#FFFFFF',
  padding: 0,
  whiteSpace: 'nowrap',
};

const chipRemoveStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 0,
  cursor: 'pointer',
  color: '#667085',
  display: 'inline-flex',
  alignItems: 'center',
};

const clearButtonStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 0,
  cursor: 'pointer',
  color: '#667085',
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
};

const dropdownStyle: React.CSSProperties = {
  position: 'absolute',
  top: 'calc(100% + 4px)',
  left: 0,
  right: 0,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#FFFFFF',
  boxShadow: '0 10px 25px rgba(0,0,0,0.10)',
  zIndex: 50,
};

/** In-flow menu for constrained sheets (e.g. mobile Move) so ~4 rows stay on-screen. */
const inlineDropdownStyle: React.CSSProperties = {
  position: 'relative',
  marginTop: 4,
  width: '100%',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#FFFFFF',
  boxShadow: '0 10px 25px rgba(0,0,0,0.10)',
  zIndex: 1,
};

const searchStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  outline: 'none',
  padding: '10px 12px',
  borderBottom: '1px solid #EAECF0',
  fontSize: 13,
};

const listStyle: React.CSSProperties = { maxHeight: 260, overflow: 'auto' };

const itemStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  background: 'var(--ng-surface-panel, #fff)',
  padding: '10px 12px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-start',
  gap: 10,
  cursor: 'pointer',
  textAlign: 'left',
};

const selectedItemStyle: React.CSSProperties = { background: '#F9FAFB' };

const emptyStyle: React.CSSProperties = { padding: '12px 12px', fontSize: 13, color: '#667085' };

