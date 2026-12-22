import { useEffect, useMemo, useRef, useState } from 'react';
import { Shapes, X } from 'lucide-react';
import { getLucideIconByName } from '../lib/lucideIcon';

export type ActivityTypeTagOption = {
  key: string;
  name: string;
  icon?: string | null;
  color?: string | null;
};

type PropsSingle = {
  types: ActivityTypeTagOption[];
  value: string | null | undefined;
  onChange: (typeKey: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  multiple?: false;
  maxResults?: number;
  /** Closed control: icon only + title tooltip (compact child-add). */
  variant?: 'default' | 'icon';
  onOpenChange?: (open: boolean) => void;
};

type PropsMulti = {
  types: ActivityTypeTagOption[];
  value: string[] | null | undefined;
  onChange: (typeKeys: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  multiple: true;
  maxResults?: number;
  variant?: 'default' | 'icon';
  onOpenChange?: (open: boolean) => void;
};

type Props = (PropsSingle | PropsMulti) & { dropdownInFlow?: boolean };

export default function ActivityTypeTagSelector({
  types,
  value,
  onChange,
  placeholder = 'Any type',
  disabled = false,
  allowClear = true,
  multiple = false,
  maxResults = 20,
  variant = 'default',
  onOpenChange,
  dropdownInFlow = false,
}: Props) {
  const iconOnly = variant === 'icon' && !multiple;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const controlRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  const selectedKeys = useMemo(() => (multiple ? (Array.isArray(value) ? value : []) : []), [multiple, value]);
  const selectedSingleKey = !multiple && typeof value === 'string' ? value : '';
  const selectedSingle = !multiple ? types.find((t) => t.key === selectedSingleKey) || null : null;
  const selected = multiple ? types.filter((t) => selectedKeys.includes(t.key)) : [];

  const filtered = useMemo(() => {
    const all = types;
    if (!query.trim()) return all.slice(0, maxResults);
    const normalized = query.trim().toLowerCase();
    return all
      .filter((t) => `${t.name} ${t.key}`.toLowerCase().includes(normalized))
      .slice(0, maxResults);
  }, [types, query, maxResults]);

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const setSingle = (typeKey: string | null) => {
    (onChange as PropsSingle['onChange'])(typeKey);
    setOpen(false);
    setQuery('');
  };

  const toggleMulti = (typeKey: string) => {
    const current = Array.isArray(value) ? value : [];
    const next = current.includes(typeKey) ? current.filter((k) => k !== typeKey) : [...current, typeKey];
    (onChange as PropsMulti['onChange'])(next);
  };

  const clear = () => {
    if (disabled || !allowClear) return;
    if (multiple) (onChange as PropsMulti['onChange'])([]);
    else (onChange as PropsSingle['onChange'])(null);
    setQuery('');
  };

  const renderChip = (t: ActivityTypeTagOption) => {
    const Icon = getLucideIconByName(t.icon);
    const iconColor = typeof t.color === 'string' && t.color.trim().startsWith('#') ? t.color.trim() : '#667085';
    return (
      <span key={t.key} style={chipStyle}>
        <span style={{ ...chipIconStyle, color: iconColor }}>
          {Icon ? <Icon size={14} /> : <Shapes size={14} />}
        </span>
        <span style={{ fontWeight: 700 }}>{t.name}</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            if (multiple) toggleMulti(t.key);
            else setSingle(null);
          }}
          style={chipRemoveStyle}
          aria-label={`Remove ${t.name}`}
        >
          <X size={14} />
        </button>
      </span>
    );
  };

  const SelectedIcon = selectedSingle ? getLucideIconByName(selectedSingle.icon) : null;
  const selectedIconColor =
    selectedSingle && typeof selectedSingle.color === 'string' && selectedSingle.color.trim().startsWith('#')
      ? selectedSingle.color.trim()
      : '#667085';

  return (
    <div
      ref={wrapperRef}
      style={{ ...containerStyle, ...(iconOnly ? { width: 'auto' } : null) }}
      onKeyDown={dropdownInFlow && open ? (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        controlRef.current?.focus();
      } : undefined}
    >
      <div
        ref={controlRef}
        style={{
          ...controlStyle,
          ...(iconOnly ? iconControlStyle : null),
          ...(disabled ? disabledControlStyle : null),
        }}
        title={iconOnly ? selectedSingle?.name || placeholder : undefined}
        aria-label={iconOnly ? selectedSingle?.name || placeholder : dropdownInFlow ? 'Activity types' : undefined}
        aria-expanded={dropdownInFlow ? open : undefined}
        role={dropdownInFlow ? 'button' : undefined}
        tabIndex={dropdownInFlow && !disabled ? 0 : undefined}
        onKeyDown={dropdownInFlow ? (event) => {
          if (disabled || event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          setOpen((v) => !v);
        } : undefined}
        onClick={() => {
          if (disabled) return;
          setOpen((v) => !v);
        }}
      >
        {iconOnly ? (
          <span style={{ ...itemIconStyle, width: 22, height: 22, color: selectedIconColor }}>
            {SelectedIcon ? <SelectedIcon size={16} /> : <Shapes size={16} />}
          </span>
        ) : !multiple ? (
          <div style={singleValueWrapStyle}>
            <span style={{ ...valueTextStyle, color: selectedSingle ? '#344054' : '#98A2B3' }}>
              {selectedSingle ? `${selectedSingle.name}` : placeholder}
            </span>
          </div>
        ) : (
          <div style={chipWrapStyle}>
            {selected.length > 0 ? selected.map(renderChip) : <span style={{ ...valueTextStyle, color: '#98A2B3' }}>{placeholder}</span>}
          </div>
        )}

        {!iconOnly &&
          (allowClear && !disabled && (multiple ? selected.length > 0 : Boolean(selectedSingle)) ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                clear();
              }}
              style={clearButtonStyle}
              aria-label="Clear selected types"
            >
              <X size={14} />
            </button>
          ) : (
            <span style={{ width: 14, height: 14 }} />
          ))}
      </div>

      {open && !disabled && (
        <div style={{ ...dropdownStyle, ...(iconOnly ? iconDropdownStyle : null), ...(dropdownInFlow ? inlineDropdownStyle : null) }}>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by key or name..."
            style={searchStyle}
            autoFocus
          />
          <div style={listStyle}>
            {filtered.map((t) => {
              const selectedNow = multiple ? selectedKeys.includes(t.key) : t.key === selectedSingleKey;
              const Icon = getLucideIconByName(t.icon);
              const iconColor = typeof t.color === 'string' && t.color.trim().startsWith('#') ? t.color.trim() : '#667085';
              return (
                <button
                  key={t.key}
                  type="button"
                  title={t.name}
                  onClick={() => (multiple ? toggleMulti(t.key) : setSingle(t.key))}
                  style={{
                    ...itemStyle,
                    ...(selectedNow ? selectedItemStyle : null),
                  }}
                >
                  <span style={{ ...itemIconStyle, color: iconColor }}>{Icon ? <Icon size={16} /> : <Shapes size={16} />}</span>
                  <div style={itemTextWrapStyle}>
                    <span style={{ fontSize: 13, color: '#111827', fontWeight: 700 }}>{t.name}</span>
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 ? <div style={emptyStyle}>No types found</div> : null}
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

const iconControlStyle: React.CSSProperties = {
  width: 38,
  minWidth: 38,
  maxWidth: 38,
  minHeight: 38,
  padding: 0,
  justifyContent: 'center',
  gap: 0,
};

const iconDropdownStyle: React.CSSProperties = {
  left: 0,
  right: 'auto',
  minWidth: 220,
};

const disabledControlStyle: React.CSSProperties = { opacity: 0.6, cursor: 'not-allowed', background: '#F9FAFB' };

const valueTextStyle: React.CSSProperties = {
  fontSize: 13,
  lineHeight: 1.4,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const singleValueWrapStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', minWidth: 0, flex: 1 };

const chipWrapStyle: React.CSSProperties = { display: 'flex', gap: 6, flexWrap: 'wrap', minWidth: 0, flex: 1 };

const chipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  borderRadius: 999,
  background: '#FFFFFF',
  padding: '3px 6px',
  fontSize: 12,
  color: '#344054',
  whiteSpace: 'nowrap',
};

const chipIconStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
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
  // Above form-wizard overlay chrome (z-index 2000) so options are not clipped under the modal.
  zIndex: 3000,
};

const inlineDropdownStyle: React.CSSProperties = { position: 'static', marginTop: 4 };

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
  gap: 10,
  cursor: 'pointer',
  textAlign: 'left',
};

const selectedItemStyle: React.CSSProperties = { background: '#F9FAFB' };

const itemIconStyle: React.CSSProperties = {
  width: 26,
  height: 26,
  borderRadius: 8,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const itemTextWrapStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', minWidth: 0 };

const emptyStyle: React.CSSProperties = { padding: '12px 12px', fontSize: 13, color: '#667085' };

