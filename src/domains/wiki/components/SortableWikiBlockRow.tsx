import type { ReactNode } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, Columns2, Copy } from 'lucide-react';
import WikiBlockDragHandle from './WikiBlockDragHandle';

type Props = {
  id: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  /** NG-772-P8B — duplicate block via serialize-clone. */
  onDuplicate?: () => void;
  /** NG-772-P7 D8 — section column picker (top-level rows only). */
  onToggleColumns?: () => void;
  columnsOpen?: boolean;
  columnsPicker?: ReactNode;
  children: ReactNode;
};

export default function SortableWikiBlockRow({
  id,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onToggleColumns,
  columnsOpen = false,
  columnsPicker,
  children,
}: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });

  return (
    <div
      ref={setNodeRef}
      className={`wiki-sortable-block${isDragging ? ' is-dragging' : ''}${
        columnsOpen ? ' is-columns-open' : ''
      }`}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      data-block-id={id}
    >
      <div className="wiki-sortable-block-chrome">
        <WikiBlockDragHandle attributes={attributes} listeners={listeners} />
        <button
          type="button"
          className="wiki-macro-block-icon-btn"
          title="Move up"
          aria-label="Move block up"
          disabled={!canMoveUp}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onMoveUp}
        >
          <ArrowUp size={14} />
        </button>
        <button
          type="button"
          className="wiki-macro-block-icon-btn"
          title="Move down"
          aria-label="Move block down"
          disabled={!canMoveDown}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onMoveDown}
        >
          <ArrowDown size={14} />
        </button>
        {onDuplicate ? (
          <button
            type="button"
            className="wiki-macro-block-icon-btn"
            title="Duplicate"
            aria-label="Duplicate block"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onDuplicate}
          >
            <Copy size={14} />
          </button>
        ) : null}
        {onToggleColumns ? (
          <button
            type="button"
            className={`wiki-macro-block-icon-btn${columnsOpen ? ' is-active' : ''}`}
            title="Columns"
            aria-label="Section columns"
            aria-expanded={columnsOpen}
            data-wiki-columns-trigger
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleColumns}
          >
            <Columns2 size={14} />
          </button>
        ) : null}
        {columnsOpen ? columnsPicker : null}
      </div>
      <div className="wiki-sortable-block-body">{children}</div>
    </div>
  );
}
