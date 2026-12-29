import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { optionLabelForId } from '../lib/multiSelectOptionIds';

export type SearchableMultiSelectOption = {
  id: string;
  label: string;
};

type Props = {
  options: SearchableMultiSelectOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  presentation?: 'dropdown' | 'tags';
  emptyLabel?: string;
};

type MenuPos = { top: number; left: number; width: number; maxHeight: number };

export default function SearchableMultiSelect({
  options,
  value,
  onChange,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  disabled = false,
  presentation = 'dropdown',
  emptyLabel = 'No options',
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const selectedIds = Array.isArray(value) ? value.filter(Boolean) : [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((option) => option.label.toLowerCase().includes(q) || option.id.toLowerCase().includes(q));
  }, [options, query]);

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
      width: Math.max(rect.width, 220),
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
      const target = event.target as Node;
      if (wrapperRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
      setQuery('');
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const toggle = (id: string) => {
    if (selectedIds.includes(id)) onChange(selectedIds.filter((item) => item !== id));
    else onChange([...selectedIds, id]);
  };

  const closedLabel =
    selectedIds.length === 0 ? (
      <span style={{ color: '#98A2B3', fontSize: presentation === 'dropdown' ? 14 : undefined }}>{placeholder}</span>
    ) : presentation === 'tags' ? (
      <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6, minWidth: 0 }}>
        {selectedIds.map((id) => {
          const label = optionLabelForId(id, options);
          return (
            <span key={id} style={chipStyle}>
              {label}
              {!disabled ? (
                <button
                  type="button"
                  aria-label={`Remove ${label}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onChange(selectedIds.filter((item) => item !== id));
                  }}
                  style={chipRemoveBtnStyle}
                >
                  <X size={12} />
                </button>
              ) : null}
            </span>
          );
        })}
      </span>
    ) : (
      <span style={{ color: '#111827', fontWeight: 500, fontSize: 14 }}>
        {selectedIds.map((id) => optionLabelForId(id, options)).join(', ')}
      </span>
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
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                style={searchInputStyle}
                autoFocus
              />
            </div>
            <div style={{ ...listStyle, maxHeight: menuPos.maxHeight - 48 }} role="listbox" aria-multiselectable="true">
              {filtered.map((option) => {
                const isSelected = selectedIds.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggle(option.id)}
                    style={{
                      ...itemStyle,
                      ...(isSelected ? selectedItemStyle : null),
                    }}
                  >
                    <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: '#111827' }}>
                      {option.label}
                    </span>
                    {isSelected ? <Check size={14} color="#111827" /> : null}
                  </button>
                );
              })}
              {filtered.length === 0 ? <div style={emptyStyle}>{emptyLabel}</div> : null}
            </div>
          </div>,
          document.body,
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
          ...(presentation === 'dropdown' ? dropdownControlStyle : null),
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
        <span style={{ flex: 1, minWidth: 0 }}>{closedLabel}</span>
        <ChevronDown size={16} color="#667085" />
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
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  cursor: 'pointer',
  minHeight: 42,
};

const dropdownControlStyle: CSSProperties = {
  borderRadius: 6,
  minHeight: 38,
  fontSize: 14,
};

const disabledControlStyle: CSSProperties = {
  opacity: 0.6,
  cursor: 'not-allowed',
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
  alignItems: 'center',
  gap: 8,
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

const chipStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '3px 8px',
  borderRadius: 999,
  background: '#F2F4F7',
  color: '#344054',
  fontSize: 12,
  fontWeight: 500,
};

const chipRemoveBtnStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  padding: 0,
  color: '#667085',
};
