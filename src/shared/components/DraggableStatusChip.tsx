import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';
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
  /**
   * When set (column-assigned chips), show a small × to move the status to the unassigned pool
   * without relying on drag-to-pool (NG-739 Ph9).
   */
  onUnassign?: () => void;
};

const sizeStyles: Record<
  NonNullable<DraggableStatusChipProps['size']>,
  { padding: string; fontSize: number; grip: number; unassign: number }
> = {
  sm: { padding: '6px 10px', fontSize: 12, grip: 12, unassign: 12 },
  md: { padding: '8px 10px', fontSize: 13, grip: 14, unassign: 14 },
};

/**
 * Draggable status pill for board/column mapping UIs. Uses **ActivityStatus.category** for background/border/text tint.
 * Reuse anywhere you need status chips inside a `DndContext` (pass a unique `dragId` per placement).
 */
export default function DraggableStatusChip({
  status,
  dragId,
  dragData,
  size = 'sm',
  onUnassign,
}: DraggableStatusChipProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: dragId,
    data: dragData,
  });
  const colors = getStatusCategoryChipColors(status.category);
  const dim = sizeStyles[size];

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.55 : 1,
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: dim.padding,
    ...(onUnassign ? { paddingRight: size === 'md' ? 28 : 24 } : null),
    borderRadius: 8,
    border: `1px solid ${colors.border}`,
    background: colors.background,
    color: colors.text,
    fontSize: dim.fontSize,
    fontWeight: 500,
    userSelect: 'none',
  };

  return (
    <div ref={setNodeRef} style={style}>
      <div
        {...listeners}
        {...attributes}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          cursor: 'grab',
          minWidth: 0,
        }}
      >
        <GripVertical size={dim.grip} color={colors.grip} style={{ flexShrink: 0 }} />
        <span>{status.name}</span>
      </div>
      {onUnassign ? (
        <button
          type="button"
          title="Move to unassigned"
          aria-label={`Unassign status ${status.name}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onUnassign();
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: 2,
            right: 2,
            width: 18,
            height: 18,
            padding: 0,
            border: 'none',
            borderRadius: 4,
            background: 'rgba(255,255,255,0.85)',
            color: '#667085',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            lineHeight: 1,
          }}
        >
          <X size={dim.unassign} strokeWidth={2.25} />
        </button>
      ) : null}
    </div>
  );
}
