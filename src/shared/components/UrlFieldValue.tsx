import { useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { Pencil } from 'lucide-react';
import { applyUrlHttpsPrefix, URL_FIELD_PLACEHOLDER, urlFieldHref } from '../lib/urlFieldValue';

const inputStyle: CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
};

const rowStyle: CSSProperties = {
  width: '100%',
  textAlign: 'left',
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: '#F9FAFB',
  cursor: 'pointer',
  minHeight: 38,
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  fontSize: 13,
  color: '#344054',
  boxSizing: 'border-box',
};

type InputProps = {
  value: string;
  disabled?: boolean;
  autoFocus?: boolean;
  onChange: (value: string) => void;
  onBlur?: (value: string) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>, value: string) => void;
};

export function UrlFieldInput({ value, disabled = false, autoFocus = false, onChange, onBlur, onKeyDown }: InputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const shouldMoveCaret = useRef(false);

  useLayoutEffect(() => {
    if (!shouldMoveCaret.current || !inputRef.current) return;
    const end = inputRef.current.value.length;
    inputRef.current.setSelectionRange(end, end);
    shouldMoveCaret.current = false;
  }, [value]);

  const emit = (raw: string) => {
    const next = applyUrlHttpsPrefix(raw);
    shouldMoveCaret.current = next !== raw;
    onChange(next);
    return next;
  };

  return (
    <input
      ref={inputRef}
      type="text"
      value={value}
      disabled={disabled}
      autoFocus={autoFocus}
      placeholder={URL_FIELD_PLACEHOLDER}
      onChange={(event) => emit(event.target.value)}
      onBlur={() => {
        const next = applyUrlHttpsPrefix(value);
        if (next !== value) onChange(next);
        onBlur?.(next);
      }}
      onKeyDown={(event) => onKeyDown?.(event, value)}
      style={inputStyle}
    />
  );
}

type ViewProps = {
  value: string;
  canEdit?: boolean;
  emptyBackground?: boolean;
  onEdit?: () => void;
};

export default function UrlFieldValue({ value, canEdit = true, emptyBackground = false, onEdit }: ViewProps) {
  const href = urlFieldHref(value);
  const empty = !value.trim();

  return (
    <div
      onClick={() => {
        if (canEdit) onEdit?.();
      }}
      style={{
        ...rowStyle,
        background: empty || emptyBackground ? '#fff' : '#F9FAFB',
        cursor: canEdit ? 'pointer' : 'default',
        color: empty ? '#98A2B3' : '#344054',
      }}
    >
      {empty ? (
        <span style={{ flex: 1, minWidth: 0 }}>Click to edit</span>
      ) : href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => event.stopPropagation()}
          style={{ flex: 1, minWidth: 0, color: '#026AA2', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
        >
          {value}
        </a>
      ) : (
        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</span>
      )}
      {canEdit ? (
        <button
          type="button"
          aria-label="Edit URL"
          onClick={(event) => {
            event.stopPropagation();
            onEdit?.();
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            padding: 2,
            color: '#667085',
            flexShrink: 0,
          }}
        >
          <Pencil size={14} />
        </button>
      ) : null}
    </div>
  );
}
