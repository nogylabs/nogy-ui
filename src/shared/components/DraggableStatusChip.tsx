import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import type { CSSProperties } from 'react';
import { getStatusCategoryChipColors } from '../lib/statusCategoryVisual';

export type DraggableStatusChipModel = {
  id: string;
  name: string;
  category: string;
};

type DraggableStatusChipProps = {
  status: DraggableStatusChipModel;
  /** Stable @dnd-kit draggable id (caller owns encoding, e.g. board `sch:` vs column modal `mch:`). */
  dragId: string;
  dragData?: Record<string, unknown>;
  /** `sm` = board settings pool/column chips; `md` = column config modal */
  size?: 'sm' | 'md';
};

const sizeStyles: Record<
  NonNullable<DraggableStatusChipProps['size']>,
  { padding: string; fontSize: number; grip: number }
> = {
  sm: { padding: '6px 10px', fontSize: 12, grip: 12 },
  md: { padding: '8px 10px', fontSize: 13, grip: 14 },
};

/**
 * Draggable status pill for board/column mapping UIs. Uses **ActivityStatus.category** for background/border/text tint.
 * Reuse anywhere you need status chips inside a `DndContext` (pass a unique `dragId` per placement).
 */
export default function DraggableStatusChip({ status, dragId, dragData, size = 'sm' }: DraggableStatusChipProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: dragId,
    data: dragData,
  });
  const colors = getStatusCategoryChipColors(status.category);
  const dim = sizeStyles[size];

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.55 : 1,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: dim.padding,
    borderRadius: 8,
    border: `1px solid ${colors.border}`,
    background: colors.background,
    color: colors.text,
    fontSize: dim.fontSize,
    fontWeight: 500,
    cursor: 'grab',
    userSelect: 'none',
  };

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <GripVertical size={dim.grip} color={colors.grip} style={{ flexShrink: 0 }} />
      <span>{status.name}</span>
    </div>
  );
}
