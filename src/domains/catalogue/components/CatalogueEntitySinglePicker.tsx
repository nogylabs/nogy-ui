import { ChevronDown, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { CatalogueEntity, CatalogueKind } from '../api/catalogue.api';
import CatalogueTypeIcon from './CatalogueTypeIcon';

/** Single-select catalogue entity picker (create-modal picker UX) with optional All. */
type Props = {
  kind: CatalogueKind;
  entities: CatalogueEntity[];
  /** null = All */
  value: string | null;
  onChange: (id: string | null) => void;
  allowAll?: boolean;
  allLabel?: string;
  placeholder?: string;
  disabled?: boolean;
};

export default function CatalogueEntitySinglePicker({
  kind,
  entities,
  value,
  onChange,
  allowAll = true,
  allLabel = 'All',
  placeholder = 'Search and select…',
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => {
    if (value == null) return null;
    return entities.find((e) => e.id === value) || null;
  }, [entities, value]);

  const available = useMemo(() => {
    const q = draft.trim().toLowerCase();
    return entities.filter((e) => {
      if (value && e.id === value) return false;
      if (!q) return true;
      return e.name.toLowerCase().includes(q) || (e.description || '').toLowerCase().includes(q);
    });
  }, [entities, value, draft]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setDraft('');
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  const pick = (id: string | null) => {
    onChange(id);
    setOpen(false);
    setDraft('');
  };

  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (allowAll && !draft.trim() && value !== null) {
        /* keep */
      }
      if (available[0]) pick(available[0].id);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const triggerLabel =
    value == null && allowAll ? allLabel : selected?.name || (value ? value.slice(0, 8) : placeholder);

  return (
    <div ref={rootRef} style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        style={{
          ...triggerStyle,
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
          <CatalogueTypeIcon kind={kind} size={14} box={26} />
          <span
            style={{
              fontSize: 13,
              fontWeight: value == null && allowAll ? 600 : 500,
              color: selected || (value == null && allowAll) ? '#344054' : '#98A2B3',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {triggerLabel}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {value != null && !disabled ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear selection"
              onClick={(e) => {
                e.stopPropagation();
                if (allowAll) pick(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  if (allowAll) pick(null);
                }
              }}
              style={{ display: 'inline-flex', color: '#667085' }}
            >
              <X size={14} />
            </span>
          ) : null}
          <ChevronDown size={16} color="#667085" />
        </div>
      </button>

      {open && !disabled ? (
        <div style={menuStyle}>
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="Search by name…"
            style={inputStyle}
          />
          <div style={{ maxHeight: 240, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {allowAll ? (
              <button
                type="button"
                onClick={() => pick(null)}
                style={{
                  ...suggestionBtnStyle,
                  fontWeight: value == null ? 650 : 500,
                  background: value == null ? 'var(--ng-surface-muted, #f8fafc)' : undefined,
                }}
              >
                {allLabel}
              </button>
            ) : null}
            {available.length === 0 ? (
              <div style={{ padding: '8px 10px', fontSize: 13, color: '#98A2B3' }}>
                {entities.length === 0 ? 'No candidates available' : 'No matches'}
              </div>
            ) : (
              available.slice(0, 80).map((entity) => (
                <button
                  key={entity.id}
                  type="button"
                  onClick={() => pick(entity.id)}
                  style={suggestionBtnStyle}
                >
                  <CatalogueTypeIcon kind={kind} size={14} box={26} />
                  <span>{entity.name}</span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

const triggerStyle: CSSProperties = {
  width: '100%',
  minHeight: 38,
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  textAlign: 'left',
};

const menuStyle: CSSProperties = {
  position: 'relative',
  marginTop: 6,
  width: '100%',
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  boxShadow: '0 8px 18px rgba(0,0,0,0.08)',
  padding: 10,
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  boxSizing: 'border-box',
};

const inputStyle: CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 13,
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
};

const suggestionBtnStyle: CSSProperties = {
  width: '100%',
  border: 'none',
  background: 'var(--ng-surface-panel, #fff)',
  textAlign: 'left',
  padding: '8px 10px',
  borderRadius: 6,
  fontSize: 13,
  color: '#344054',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  gap: 8,
};
