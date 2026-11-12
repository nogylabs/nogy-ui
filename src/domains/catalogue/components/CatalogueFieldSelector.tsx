import { ChevronDown, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { CatalogueKind } from '../api/catalogue.api';
import CatalogueTypeIcon from './CatalogueTypeIcon';

export type CatalogueFieldOption = {
  id: string;
  label: string;
  kind?: string;
  meta?: Record<string, string | null>;
};

type CatalogueFieldSource = 'product' | 'service' | 'component' | 'productVersion';

function kindFromSource(source: CatalogueFieldSource, optKind?: string): CatalogueKind | null {
  if (source === 'productVersion') return null;
  if (optKind === 'product' || optKind === 'service' || optKind === 'component') return optKind;
  if (source === 'product' || source === 'service' || source === 'component') return source;
  return null;
}

type Props = {
  workspaceId: string;
  source: CatalogueFieldSource;
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  /** Cascade: selected product ids */
  productIds?: string[];
  /** Cascade: selected service ids */
  serviceIds?: string[];
};

function apiBase(): string {
  return ((window as any)._env_?.REACT_APP_API_BASE_URL as string) || '';
}

export default function CatalogueFieldSelector({
  workspaceId,
  source,
  value,
  onChange,
  disabled = false,
  placeholder,
  productIds,
  serviceIds,
}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [options, setOptions] = useState<CatalogueFieldOption[]>([]);
  const [loading, setLoading] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => (Array.isArray(value) ? value.map(String) : []), [value]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams({ source });
        if (productIds?.length) params.set('productIds', productIds.join(','));
        if (serviceIds?.length) params.set('serviceIds', serviceIds.join(','));
        const res = await fetch(
          `${apiBase()}/api/workspaces/${workspaceId}/catalogue/field-options?${params}`,
          { credentials: 'include' },
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((data as any)?.error || 'Failed to load options');
        if (!cancelled) setOptions((data as any).items || []);
      } catch {
        if (!cancelled) setOptions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workspaceId, source, productIds?.join(','), serviceIds?.join(',')]);

  const labelById = useMemo(() => {
    const map = new Map(options.map((o) => [o.id, o.label]));
    return map;
  }, [options]);

  const available = useMemo(
    () =>
      options.filter((o) => {
        if (selectedSet.has(o.id)) return false;
        if (!draft.trim()) return true;
        return o.label.toLowerCase().includes(draft.trim().toLowerCase());
      }),
    [options, selectedSet, draft],
  );

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    if (open) {
      setDraft('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const add = (id: string) => {
    if (!id || selectedSet.has(id)) return;
    onChange([...selected, id]);
    setDraft('');
  };

  const remove = (id: string) => {
    onChange(selected.filter((x) => x !== id));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && available[0]) {
      e.preventDefault();
      add(available[0].id);
    } else if (e.key === 'Backspace' && !draft && selected.length) {
      onChange(selected.slice(0, -1));
    }
  };

  const defaultPlaceholder =
    source === 'product'
      ? 'Add products'
      : source === 'service'
        ? 'Add services'
        : source === 'component'
          ? 'Add components'
          : 'Add versions';

  return (
    <div ref={rootRef} style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        style={triggerStyle}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flex: 1, minWidth: 0, alignItems: 'center' }}>
          {selected.length === 0 ? (
            <>
              {(() => {
                const leadKind = kindFromSource(source);
                return leadKind ? <CatalogueTypeIcon kind={leadKind} size={14} box={26} /> : null;
              })()}
              <span style={{ color: '#98A2B3' }}>{placeholder || defaultPlaceholder}</span>
            </>
          ) : (
            selected.map((id) => {
              const opt = options.find((o) => o.id === id);
              const chipKind = kindFromSource(source, opt?.kind);
              return (
                <span key={id} style={chipStyle}>
                  {chipKind ? <CatalogueTypeIcon kind={chipKind} size={11} box={18} /> : null}
                  {labelById.get(id) || id.slice(0, 8)}
                  {!disabled ? (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') remove(id);
                      }}
                      style={{ display: 'inline-flex', cursor: 'pointer' }}
                    >
                      <X size={12} />
                    </span>
                  ) : null}
                </span>
              );
            })
          )}
        </div>
        <ChevronDown size={16} color="#98A2B3" />
      </button>

      {open && !disabled ? (
        <div style={menuStyle}>
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={loading ? 'Loading…' : 'Filter…'}
            style={inputStyle}
          />
          <div style={{ maxHeight: 220, overflowY: 'auto' }}>
            {available.length === 0 ? (
              <div style={{ padding: '10px 12px', fontSize: 13, color: '#98A2B3' }}>
                {loading
                  ? 'Loading…'
                  : options.length === 0
                    ? 'No catalogue items attached to this workspace'
                    : 'No matches'}
              </div>
            ) : (
              available.map((opt) => {
                const optKind = kindFromSource(source, opt.kind);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    style={{ ...optionStyle, display: 'flex', alignItems: 'center', gap: 8 }}
                    onClick={() => add(opt.id)}
                  >
                    {optKind ? <CatalogueTypeIcon kind={optKind} size={14} box={26} /> : null}
                    {opt.label}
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
  cursor: 'pointer',
  textAlign: 'left',
};

const chipStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '2px 8px',
  borderRadius: 999,
  background: '#EFF8FF',
  color: '#175CD3',
  fontSize: 12,
  fontWeight: 600,
};

const menuStyle: CSSProperties = {
  position: 'absolute',
  zIndex: 40,
  top: 'calc(100% + 4px)',
  left: 0,
  right: 0,
  background: '#fff',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
  overflow: 'hidden',
};

const inputStyle: CSSProperties = {
  width: '100%',
  border: 'none',
  borderBottom: '1px solid #EAECF0',
  padding: '10px 12px',
  fontSize: 13,
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
};

const optionStyle: CSSProperties = {
  width: '100%',
  textAlign: 'left',
  border: 'none',
  background: 'transparent',
  padding: '8px 12px',
  fontSize: 13,
  cursor: 'pointer',
};
