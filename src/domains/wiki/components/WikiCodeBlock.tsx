import { useEffect, useRef, useState } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import { showToast } from '../../../shared/components/toast';
import '../styles/wiki-code-block.css';

type Props = {
  lang: string;
  source: string;
  /** When set, block is editable (Wiki edit mode). */
  onChange?: (next: { lang: string; source: string }) => void;
  onCopy?: () => void;
  onDelete?: () => void;
};

function autosizeTextarea(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = '0px';
  el.style.height = `${Math.max(el.scrollHeight, 40)}px`;
}

export default function WikiCodeBlock({ lang, source, onChange, onCopy, onDelete }: Props) {
  const editable = typeof onChange === 'function';
  const [copyLabel, setCopyLabel] = useState('Copy');
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!editable) return;
    autosizeTextarea(editorRef.current);
  }, [editable, source]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(source);
      setCopyLabel('Copied');
      window.setTimeout(() => setCopyLabel('Copy'), 1500);
    } catch {
      showToast({ variant: 'red', message: 'Could not copy code' });
    }
  };

  return (
    <div className={`wiki-block wiki-code-block${editable ? ' is-editing' : ''}`}>
      <div className="wiki-code-block-header">
        {editable ? (
          <input
            type="text"
            className="wiki-code-block-lang-input"
            value={lang}
            aria-label="Code language"
            placeholder="language"
            onChange={(event) => onChange?.({ lang: event.target.value, source })}
          />
        ) : (
          <span className="wiki-code-block-lang">{lang || 'code'}</span>
        )}
        {!editable && (
          <div className="wiki-code-block-header-actions">
            <button
              type="button"
              className="wiki-code-block-copy"
              title="Copy code"
              aria-label="Copy code"
              onClick={() => void handleCopy()}
            >
              <Copy size={14} aria-hidden style={{ marginRight: 4, verticalAlign: '-2px' }} />
              {copyLabel}
            </button>
          </div>
        )}
      </div>
      {editable ? (
        <textarea
          ref={editorRef}
          className="wiki-code-block-editor"
          value={source}
          aria-label="Code source"
          spellCheck={false}
          rows={1}
          onChange={(event) => {
            onChange?.({ lang, source: event.target.value });
            autosizeTextarea(event.target);
          }}
        />
      ) : (
        <pre className="wiki-code-block-pane">
          <code>{source}</code>
        </pre>
      )}
      {onCopy || onDelete ? (
        <div className="wiki-code-block-controls" aria-label="Code block controls">
          {onCopy ? (
            <button
              type="button"
              className="wiki-macro-block-icon-btn"
              title="Copy"
              aria-label="Copy code block"
              onMouseDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onCopy();
              }}
            >
              <Copy size={15} />
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              className="wiki-macro-block-icon-btn"
              title="Delete"
              aria-label="Delete code block"
              onMouseDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onDelete();
              }}
            >
              <Trash2 size={15} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
