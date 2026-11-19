import { Settings } from 'lucide-react';
import MermaidRenderer from '../../../shared/rich-document/mermaid/MermaidRenderer';

type Props = {
  source: string;
  /** When set, diagram click opens the shared Mermaid modal (view or edit). */
  onOpenModal?: () => void;
};

export default function WikiDiagramBlock({ source, onOpenModal }: Props) {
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
      {onOpenModal ? (
        <div className="wiki-diagram-block-controls" aria-label="Mermaid diagram controls">
          <button
            type="button"
            className="wiki-macro-block-icon-btn"
            title="Open"
            aria-label="Open Mermaid modal"
            onClick={onOpenModal}
          >
            <Settings size={15} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
