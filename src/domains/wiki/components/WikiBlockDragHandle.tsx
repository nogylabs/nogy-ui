import { GripVertical } from 'lucide-react';
import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core';

type Props = {
  attributes?: DraggableAttributes;
  listeners?: DraggableSyntheticListeners;
  label?: string;
};

/** Handle-only drag activator — never bind listeners to selectable text. */
export default function WikiBlockDragHandle({
  attributes,
  listeners,
  label = 'Drag to reorder',
}: Props) {
  return (
    <button
      type="button"
      className="wiki-block-drag-handle"
      title={label}
      aria-label={label}
      data-wiki-drag-handle
      onMouseDown={(e) => e.stopPropagation()}
      {...attributes}
      {...listeners}
    >
      <GripVertical size={14} />
    </button>
  );
}
