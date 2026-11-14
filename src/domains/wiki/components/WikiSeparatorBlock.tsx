import { Copy, Trash2 } from 'lucide-react';

type Props = {
  onCopy?: () => void;
  onDelete?: () => void;
};

export default function WikiSeparatorBlock({ onCopy, onDelete }: Props) {
  return (
    <div className="wiki-block wiki-separator-block">
      <hr />
      {onCopy || onDelete ? (
        <div className="wiki-separator-block-controls" aria-label="Separator controls">
          {onCopy ? (
            <button
              type="button"
              className="wiki-macro-block-icon-btn"
              title="Copy"
              aria-label="Copy separator"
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
              aria-label="Delete separator"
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
