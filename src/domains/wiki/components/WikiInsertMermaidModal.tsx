import { useEffect, useState } from 'react';
import { GitGraph, Maximize2, Minimize2, X } from 'lucide-react';
import MermaidRenderer from '../../../shared/rich-document/mermaid/MermaidRenderer';
import { validateMermaidSourceSize } from '../../../shared/rich-document/mermaid/mermaid-validation';
import { showToast } from '../../../shared/components/toast';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

const DEFAULT_SOURCE = `graph TD
  A[Start] --> B[End]`;

export type WikiMermaidModalMode = 'add' | 'view' | 'edit';

type Props = {
  open: boolean;
  onClose: () => void;
  onInsert: (source: string) => void;
  initialSource?: string;
  title?: string;
  submitLabel?: string;
  /** NG-772-P7 — shared Add / View / Edit surface. */
  mode?: WikiMermaidModalMode;
};

export default function WikiInsertMermaidModal({
  open,
  onClose,
  onInsert,
  initialSource,
  title,
  submitLabel,
  mode = 'add',
}: Props) {
  const readOnly = mode === 'view';
  const [source, setSource] = useState(DEFAULT_SOURCE);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (open) {
      setSource(initialSource ?? DEFAULT_SOURCE);
      setExpanded(false);
    }
  }, [initialSource, open]);

  const handleClose = () => {
    setSource(initialSource ?? DEFAULT_SOURCE);
    setExpanded(false);
    onClose();
  };

  useCancelOnEscape(open, handleClose);

  if (!open) return null;

  const resolvedTitle =
    title ??
    (mode === 'view'
      ? 'Mermaid diagram'
      : mode === 'edit'
        ? 'Edit Mermaid diagram'
        : 'Insert Mermaid diagram');
  const resolvedSubmit =
    submitLabel ?? (mode === 'edit' ? 'Apply changes' : 'Insert diagram');

  const handleInsert = () => {
    if (readOnly) return;
    const trimmed = source.trim();
    if (!trimmed) {
      showToast({ variant: 'yellow', message: 'Enter diagram source' });
      return;
    }
    const sizeCheck = validateMermaidSourceSize(trimmed);
    if (!sizeCheck.ok) {
      showToast({ variant: 'yellow', message: sizeCheck.message });
      return;
    }
    onInsert(trimmed);
    handleClose();
  };

  return (
    <div className="wiki-modal-overlay" onClick={handleClose}>
      <div
        className={`wiki-modal wiki-modal-lg wiki-modal-mermaid${expanded ? ' is-expanded' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={resolvedTitle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wiki-mermaid-modal-header">
          <h3>{resolvedTitle}</h3>
          <div className="wiki-mermaid-modal-header-actions">
            <button
              type="button"
              className="wiki-btn-icon"
              title={expanded ? 'Restore size' : 'Expand'}
              aria-label={expanded ? 'Restore modal size' : 'Expand modal'}
              aria-pressed={expanded}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
            <button
              type="button"
              className="wiki-btn-icon"
              title="Close"
              aria-label="Close"
              onClick={handleClose}
            >
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="wiki-mermaid-modal-body">
          <label className="wiki-modal-field wiki-mermaid-modal-code">
            <span className="wiki-modal-label">Diagram source</span>
            <textarea
              className="wiki-mermaid-source-input"
              spellCheck={false}
              value={source}
              readOnly={readOnly}
              aria-readonly={readOnly}
              onChange={(e) => {
                if (!readOnly) setSource(e.target.value);
              }}
              rows={8}
            />
          </label>
          <div className="wiki-mermaid-modal-preview">
            <span className="wiki-modal-label">Preview</span>
            <div className="wiki-mermaid-modal-preview-pane">
              {source.trim() ? (
                <MermaidRenderer source={source} />
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: '#667085' }}>Enter source to preview</p>
              )}
            </div>
          </div>
        </div>
        <div className="wiki-modal-actions">
          <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-ghost" onClick={handleClose}>
            {readOnly ? 'Close' : 'Cancel'}
          </button>
          {!readOnly ? (
            <button
              type="button"
              className="wiki-btn wiki-btn-sm wiki-btn-primary"
              disabled={!source.trim()}
              onClick={handleInsert}
            >
              <GitGraph size={14} />
              {resolvedSubmit}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
