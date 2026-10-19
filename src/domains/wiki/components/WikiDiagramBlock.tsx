import { useState } from 'react';
import { Eye, Settings, Trash2 } from 'lucide-react';
import MermaidRenderer from '../../../shared/rich-document/mermaid/MermaidRenderer';

type Props = {
  source: string;
  onSourceChange?: (source: string) => void;
  onDelete?: () => void;
};

export default function WikiDiagramBlock({ source, onSourceChange, onDelete }: Props) {
  const [mode, setMode] = useState<'preview' | 'source'>('preview');

  return (
    <div className="wiki-block wiki-diagram-block">
      {mode === 'source' ? (
        <textarea
          className="wiki-diagram-source-editor"
          spellCheck={false}
          value={source}
          rows={8}
          aria-label="Mermaid diagram source"
          onChange={(event) => onSourceChange?.(event.target.value)}
        />
      ) : (
        <button
          type="button"
          className="wiki-diagram-preview-button"
          title="Edit Mermaid source"
          aria-label="Edit Mermaid source"
          onClick={() => setMode('source')}
        >
          <MermaidRenderer source={source} />
        </button>
      )}
      {(onSourceChange || onDelete) && (
        <div className="wiki-diagram-block-controls" aria-label="Mermaid diagram controls">
          {onSourceChange && mode === 'source' ? (
            <button
              type="button"
              className="wiki-macro-block-icon-btn"
              title="Preview"
              aria-label="Preview Mermaid diagram"
              onClick={() => setMode('preview')}
            >
              <Eye size={15} />
            </button>
          ) : null}
          {onSourceChange && mode === 'preview' ? (
            <button
              type="button"
              className="wiki-macro-block-icon-btn"
              title="Edit source"
              aria-label="Edit Mermaid source"
              onClick={() => setMode('source')}
            >
              <Settings size={15} />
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
