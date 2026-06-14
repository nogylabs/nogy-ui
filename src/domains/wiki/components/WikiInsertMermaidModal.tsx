import { useEffect, useState } from 'react';
import { GitGraph } from 'lucide-react';
import MermaidRenderer from '../../../shared/rich-document/mermaid/MermaidRenderer';
import { validateMermaidSourceSize } from '../../../shared/rich-document/mermaid/mermaid-validation';
import { showToast } from '../../../shared/components/toast';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

const DEFAULT_SOURCE = `graph TD
  A[Start] --> B[End]`;

type Props = {
  open: boolean;
  onClose: () => void;
  onInsert: (source: string) => void;
  initialSource?: string;
  title?: string;
  submitLabel?: string;
};

export default function WikiInsertMermaidModal({
  open,
  onClose,
  onInsert,
  initialSource,
  title = 'Insert Mermaid diagram',
  submitLabel = 'Insert diagram',
}: Props) {
  const [source, setSource] = useState(DEFAULT_SOURCE);

  useEffect(() => {
    if (open) setSource(initialSource ?? DEFAULT_SOURCE);
  }, [initialSource, open]);

  const handleClose = () => {
    setSource(initialSource ?? DEFAULT_SOURCE);
    onClose();
  };

  useCancelOnEscape(open, handleClose);

  if (!open) return null;

  const handleInsert = () => {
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
      <div className="wiki-modal wiki-modal-lg wiki-modal-mermaid" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <div className="wiki-mermaid-modal-body">
          <label className="wiki-modal-field">
            <span className="wiki-modal-label">Diagram source</span>
            <textarea
              className="wiki-mermaid-source-input"
              spellCheck={false}
              value={source}
              onChange={(e) => setSource(e.target.value)}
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
            Cancel
          </button>
          <button
            type="button"
            className="wiki-btn wiki-btn-sm wiki-btn-primary"
            disabled={!source.trim()}
            onClick={handleInsert}
          >
            <GitGraph size={14} />
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
