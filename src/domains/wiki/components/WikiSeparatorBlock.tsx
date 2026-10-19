import { Trash2 } from 'lucide-react';

type Props = {
  onDelete?: () => void;
};

export default function WikiSeparatorBlock({ onDelete }: Props) {
  return (
    <div className="wiki-block wiki-separator-block">
      <hr />
      {onDelete ? (
        <div className="wiki-separator-block-controls" aria-label="Separator controls">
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
        </div>
      ) : null}
    </div>
  );
}
