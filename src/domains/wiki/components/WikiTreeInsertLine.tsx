import { useDroppable } from '@dnd-kit/core';
import { wikiInsertBeforeId } from '../lib/wiki-tree-dnd';

type Props = {
  pageId: string;
  depth: number;
  /** User can manage wiki — zone is rendered. */
  enabled: boolean;
  /** A drag is in progress — droppable is live. */
  active: boolean;
};

export default function WikiTreeInsertLine({ pageId, depth, enabled, active }: Props) {
  const { setNodeRef, isOver } = useDroppable({
    id: wikiInsertBeforeId(pageId),
    disabled: !enabled || !active,
  });

  if (!enabled) return null;

  return (
    <div
      ref={setNodeRef}
      className={`wiki-tree-insert-zone${isOver ? ' is-over' : ''}`}
      style={{ left: 8 + depth * 14 }}
      aria-hidden
    />
  );
}
