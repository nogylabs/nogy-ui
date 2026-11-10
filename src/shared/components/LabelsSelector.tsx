import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, X } from 'lucide-react';

export type LabelsSelectorOption = {
  id: string;
  label: string;
  color?: string | null;
};

type Props = {
  value: string[];
  onChange: (labels: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  /** Predefined labels from field options (optional). */
  suggestions?: LabelsSelectorOption[];
};

function normalizeTag(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}

function tagKey(tag: string): string {
  return tag.trim().toLowerCase();
}

export default function LabelsSelector({
  value,
  onChange,
  disabled = false,
  placeholder = 'Add labels',
  suggestions = [],
}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => value.map((v) => normalizeTag(String(v))).filter(Boolean), [value]);
  const selectedKeys = useMemo(() => new Set(selected.map(tagKey)), [selected]);

  const availableSuggestions = useMemo(
    () => suggestions.filter((s) => !selectedKeys.has(tagKey(s.label))),
    [suggestions, selectedKeys],
  );

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setDraft('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const addLabel = (raw: string) => {
    const next = normalizeTag(raw);
    if (!next) return;
    if (selectedKeys.has(tagKey(next))) return;
    onChange([...selected, next]);
    setDraft('');
  };

  const removeLabel = (label: string) => {
    const key = tagKey(label);
    onChange(selected.filter((item) => tagKey(item) !== key));
  };

  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addLabel(draft);
    } else if (e.key === 'Backspace' && !draft && selected.length > 0) {
      onChange(selected.slice(0, -1));
    }
  };

  return (
    <div ref={rootRef} style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        style={{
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
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
            alignItems: 'center',
            flex: 1,
            minWidth: 0,
          }}
        >
          {selected.length > 0 ? (
            selected.map((label) => (
              <span key={label} style={chipStyle}>
                {label}
              </span>
            ))
          ) : (
            <span style={{ fontSize: 13, color: '#98A2B3' }}>{placeholder}</span>
          )}
        </div>
        <ChevronDown size={16} color="#667085" style={{ flexShrink: 0 }} />
      </button>

      {open && !disabled && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            background: 'var(--ng-surface-panel, #fff)',
            border: '1px solid #EAECF0',
            borderRadius: 10,
            boxShadow: '0 10px 25px rgba(0,0,0,0.10)',
            zIndex: 50,
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {selected.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {selected.map((label) => (
                <span key={label} style={chipRemovableStyle}>
                  {label}
                  <button
                    type="button"
                    aria-label={`Remove ${label}`}
                    onClick={() => removeLabel(label)}
                    style={chipRemoveBtnStyle}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}

          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onInputKeyDown}
            onBlur={() => {
              if (draft.trim()) addLabel(draft);
            }}
            placeholder="Type a label and press Enter"
            style={inputStyle}
          />

          {availableSuggestions.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: '#667085', textTransform: 'uppercase' }}>
                Suggestions
              </span>
              {availableSuggestions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => addLabel(option.label)}
                  style={suggestionBtnStyle}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const chipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '3px 8px',
  borderRadius: 999,
  background: '#F2F4F7',
  color: '#344054',
  fontSize: 12,
  fontWeight: 500,
};

const chipRemovableStyle: React.CSSProperties = {
  ...chipStyle,
  gap: 4,
  paddingRight: 4,
};

const chipRemoveBtnStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 0,
  display: 'inline-flex',
  alignItems: 'center',
  cursor: 'pointer',
  color: '#667085',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 13,
  outline: 'none',
};

const suggestionBtnStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  background: 'var(--ng-surface-panel, #fff)',
  textAlign: 'left',
  padding: '8px 10px',
  borderRadius: 6,
  fontSize: 13,
  color: '#344054',
  cursor: 'pointer',
};
