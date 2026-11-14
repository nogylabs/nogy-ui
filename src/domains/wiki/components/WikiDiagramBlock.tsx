import { Copy, Settings, Trash2 } from 'lucide-react';
import MermaidRenderer from '../../../shared/rich-document/mermaid/MermaidRenderer';

type Props = {
  source: string;
  /** When set, diagram click opens the shared Mermaid modal (view or edit). */
  onOpenModal?: () => void;
  onCopy?: () => void;
  onDelete?: () => void;
};

export default function WikiDiagramBlock({ source, onOpenModal, onCopy, onDelete }: Props) {
  return (
    <div className="wiki-block wiki-diagram-block">
      <button
        type="button"
        className="wiki-diagram-preview-button"
        title={onOpenModal ? 'Open Mermaid diagram' : undefined}
        aria-label={onOpenModal ? 'Open Mermaid diagram' : 'Mermaid diagram'}
        onClick={() => onOpenModal?.()}
        disabled={!onOpenModal}
      >
        <MermaidRenderer source={source} />
      </button>
      {(onOpenModal || onCopy || onDelete) && (
        <div className="wiki-diagram-block-controls" aria-label="Mermaid diagram controls">
          {onOpenModal ? (
            <button
              type="button"
              className="wiki-macro-block-icon-btn"
              title="Open"
              aria-label="Open Mermaid modal"
              onClick={onOpenModal}
            >
              <Settings size={15} />
            </button>
          ) : null}
          {onCopy ? (
            <button
              type="button"
              className="wiki-macro-block-icon-btn"
              title="Copy"
              aria-label="Copy Mermaid diagram"
              onClick={onCopy}
            >
              <Copy size={15} />
            </button>
          ) : null}
          {onDelete && (
            <button
              type="button"
              className="wiki-macro-block-icon-btn"
              title="Delete"
              aria-label="Delete Mermaid diagram"
              onClick={onDelete}
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
