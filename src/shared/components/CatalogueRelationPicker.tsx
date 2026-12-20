import { ChevronDown, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import CatalogueTypeIcon, { type CatalogueKind } from './CatalogueTypeIcon';

export type CatalogueRelationOption = {
  id: string;
  name: string;
  description?: string;
  type?: CatalogueKind;
};

/**
 * LabelsSelector-style multi select for catalogue links (ids, not free-text).
 * Search filters options so large catalogues (100+ products / 200+ components) stay usable.
 */
type Props = {
  title: string;
  description: string;
  entities: CatalogueRelationOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Show type icon on trigger / suggestions (product / service / component). */
  optionKind?: CatalogueKind;
};

export default function CatalogueRelationPicker({
  title,
  description,
  entities,
  selected,
  onChange,
  placeholder = 'Search and select…',
  disabled = false,
  optionKind,
}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedIds = useMemo(() => selected.map(String).filter(Boolean), [selected]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const labelById = useMemo(() => new Map(entities.map((e) => [e.id, e.name])), [entities]);

  const available = useMemo(() => {
    const q = draft.trim().toLowerCase();
    return entities.filter((e) => {
      if (selectedSet.has(e.id)) return false;
      if (!q) return true;
      return e.name.toLowerCase().includes(q) || (e.description || '').toLowerCase().includes(q);
    });
  }, [entities, selectedSet, draft]);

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
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      rootRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }, [open]);

  const add = (id: string) => {
    if (!id || selectedSet.has(id)) return;
    onChange([...selectedIds, id]);
    setDraft('');
  };

  const remove = (id: string) => {
    onChange(selectedIds.filter((x) => x !== id));
  };

  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && available[0]) {
      e.preventDefault();
      add(available[0].id);
    } else if (e.key === 'Backspace' && !draft && selectedIds.length > 0) {
      onChange(selectedIds.slice(0, -1));
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ marginBottom: 6 }}>
        <div style={{ fontSize: 13, fontWeight: 600 }}>{title}</div>
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{description}</div>
      </div>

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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', flex: 1, minWidth: 0 }}>
            {optionKind ? <CatalogueTypeIcon kind={optionKind} size={14} box={26} /> : null}
            {selectedIds.length > 0 ? (
              selectedIds.map((id) => (
                <span key={id} style={chipStyle}>
                  {optionKind ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <CatalogueTypeIcon kind={optionKind} size={11} box={18} />
                      {labelById.get(id) || id.slice(0, 8)}
                    </span>
                  ) : (
                    labelById.get(id) || id.slice(0, 8)
                  )}
                </span>
              ))
            ) : (
              <span style={{ fontSize: 13, color: '#98A2B3' }}>{placeholder}</span>
            )}
          </div>
          <ChevronDown size={16} color="#667085" style={{ flexShrink: 0 }} />
        </button>

        {open && !disabled ? (
          <div style={menuStyle}>
            {selectedIds.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {selectedIds.map((id) => (
                  <span key={id} style={chipRemovableStyle}>
                    {labelById.get(id) || id.slice(0, 8)}
                    <button
                      type="button"
                      aria-label={`Remove ${labelById.get(id) || id}`}
                      onClick={() => remove(id)}
                      style={chipRemoveBtnStyle}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}

            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder="Search by name…"
              style={inputStyle}
            />

            <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: '#667085', textTransform: 'uppercase' }}>
                Suggestions
              </span>
              {available.length === 0 ? (
                <div style={{ padding: '8px 10px', fontSize: 13, color: '#98A2B3' }}>
                  {entities.length === 0 ? 'No candidates available' : 'No matches'}
                </div>
              ) : (
                available.slice(0, 80).map((entity) => (
                  <button
                    key={entity.id}
                    type="button"
                    onClick={() => add(entity.id)}
                    style={suggestionBtnStyle}
                  >
                    {optionKind || entity.type ? (
                      <CatalogueTypeIcon kind={(optionKind || entity.type) as CatalogueKind} size={14} box={26} />
                    ) : null}
                    <span>{entity.name}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : null}
      </div>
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

const chipStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '3px 8px',
  borderRadius: 999,
  background: '#F2F4F7',
  color: '#344054',
  fontSize: 12,
  fontWeight: 500,
};

const chipRemovableStyle: CSSProperties = {
  ...chipStyle,
  gap: 4,
  paddingRight: 4,
};

const chipRemoveBtnStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 0,
  display: 'inline-flex',
  alignItems: 'center',
  cursor: 'pointer',
  color: '#667085',
};

/** In-flow panel so the parent modal grows vertically instead of clipping an absolute dropdown. */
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
