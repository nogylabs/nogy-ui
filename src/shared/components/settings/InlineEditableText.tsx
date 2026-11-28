import { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';

type Variant = 'title' | 'description';

type Props = {
  value: string;
  onChange: (next: string) => void;
  variant: Variant;
  readOnly?: boolean;
  required?: boolean;
  placeholder?: string;
  emptyHint?: string;
};

/**
 * Document-style inline edit (name / description). Confirms to local draft only.
 */
export default function InlineEditableText({
  value,
  onChange,
  variant,
  readOnly = false,
  required = false,
  placeholder,
  emptyHint,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      if (variant === 'title' && 'select' in inputRef.current) {
        inputRef.current.select();
      }
    }
  }, [editing, variant]);

  const startEdit = () => {
    if (readOnly) return;
    setError(null);
    setDraft(value);
    setEditing(true);
  };

  const cancel = () => {
    setDraft(value);
    setError(null);
    setEditing(false);
  };

  const confirm = () => {
    const next = draft.trim();
    if (required && !next) {
      setError('Name is required');
      return;
    }
    onChange(variant === 'title' ? next : draft);
    setError(null);
    setEditing(false);
  };

  if (editing) {
    if (variant === 'title') {
      return (
        <div style={{ width: '100%' }}>
          <input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={confirm}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                confirm();
              }
              if (e.key === 'Escape') {
                e.preventDefault();
                cancel();
              }
            }}
            placeholder={placeholder}
            aria-label="Configuration name"
            style={titleInputStyle}
          />
          {error ? <div style={errorStyle}>{error}</div> : null}
        </div>
      );
    }

    return (
      <textarea
        ref={inputRef as React.RefObject<HTMLTextAreaElement>}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={confirm}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            cancel();
          }
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            confirm();
          }
        }}
        placeholder={placeholder || emptyHint || 'Add a description…'}
        aria-label="Configuration description"
        rows={Math.min(6, Math.max(2, draft.split('\n').length + 1))}
        style={descriptionInputStyle}
      />
    );
  }

  const display =
    variant === 'description' && !value.trim()
      ? emptyHint || 'Add a description…'
      : value || placeholder || '';

  return (
    <button
      type="button"
      onClick={startEdit}
      disabled={readOnly}
      style={{
        ...displayButtonStyle,
        cursor: readOnly ? 'default' : 'text',
        opacity: readOnly ? 0.85 : 1,
      }}
      aria-label={variant === 'title' ? 'Edit name' : 'Edit description'}
    >
      <span
        style={
          variant === 'title'
            ? titleTextStyle
            : {
                ...descriptionTextStyle,
                color: !value.trim() ? '#98A2B3' : '#667085',
                fontStyle: !value.trim() ? 'italic' : 'normal',
              }
        }
      >
        {display}
      </span>
      {!readOnly && (
        <span style={pencilWrapStyle} aria-hidden>
          <Pencil size={variant === 'title' ? 16 : 14} />
        </span>
      )}
    </button>
  );
}

const displayButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'flex-start',
  gap: 8,
  maxWidth: '100%',
  width: 'fit-content',
  textAlign: 'left',
  background: 'none',
  border: 'none',
  padding: 0,
  margin: 0,
};

const titleTextStyle: React.CSSProperties = {
  fontSize: 22,
  fontWeight: 600,
  color: '#111827',
  lineHeight: 1.3,
  wordBreak: 'break-word',
};

const descriptionTextStyle: React.CSSProperties = {
  fontSize: 14,
  lineHeight: 1.45,
  wordBreak: 'break-word',
  whiteSpace: 'pre-wrap',
};

const pencilWrapStyle: React.CSSProperties = {
  color: '#98A2B3',
  flexShrink: 0,
  marginTop: 4,
  opacity: 0.7,
};

const titleInputStyle: React.CSSProperties = {
  width: '100%',
  fontSize: 22,
  fontWeight: 600,
  color: '#111827',
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  padding: '8px 10px',
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
};

const descriptionInputStyle: React.CSSProperties = {
  width: '100%',
  fontSize: 14,
  color: '#344054',
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  padding: '8px 10px',
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
  resize: 'vertical',
  minHeight: 64,
};

const errorStyle: React.CSSProperties = {
  marginTop: 6,
  fontSize: 12,
  color: '#B42318',
};
