import { useDroppable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
import ActionButton from '../ActionButton';
import {
  KANBAN_DRAG_INVALID_BG,
  KANBAN_DRAG_VALID_BG,
  KANBAN_DRAG_VALID_BORDER,
  KANBAN_DRAG_ZONE_BG,
  KANBAN_DRAG_ZONE_BORDER,
} from './kanbanDragChrome';

export type KanbanDragStatusHint = {
  id: string;
  name: string;
};

export type KanbanDragSessionChrome = {
  active: boolean;
  canDrop: boolean;
  isSource: boolean;
  /** Available target statuses (or modal hint labels). */
  statusHints?: KanbanDragStatusHint[];
  /** Optional footnote under status chips (e.g. opens modal). */
  hintNote?: string;
};

type KanbanColumnShellProps = {
  droppableId: string;
  title: string;
  count?: number;
  subtitle?: string;
  /** Top accent stripe on the scroll body (board Kanban column chrome). */
  accentColor?: string;
  children: ReactNode;
  emptyLabel?: string;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  hidden?: boolean;
  isEmpty?: boolean;
  /** Jira-like drag session (NG-757-P8). */
  dragSession?: KanbanDragSessionChrome;
};

export default function KanbanColumnShell({
  droppableId,
  title,
  count,
  subtitle,
  accentColor,
  children,
  emptyLabel = 'No items',
  hasMore,
  loadingMore,
  onLoadMore,
  hidden,
  isEmpty,
  dragSession,
}: KanbanColumnShellProps) {
  const dragActive = Boolean(dragSession?.active);
  const canDrop = Boolean(dragSession?.canDrop);
  const isSource = Boolean(dragSession?.isSource);
  const showTargets = dragActive && canDrop && !isSource;
  const showInvalid = dragActive && !canDrop && !isSource;
  /** Hide all column cards while dragging so drop mapping stays clear (keep DragOverlay). */
  const hideCards = dragActive;

  const { setNodeRef, isOver } = useDroppable({
    id: droppableId,
    disabled: dragActive && !canDrop && !isSource,
  });

  if (hidden) return null;

  const childCount = count;
  const validChrome = showTargets || (isOver && canDrop);
  const bodyBg = showTargets
    ? KANBAN_DRAG_VALID_BG
    : showInvalid
      ? KANBAN_DRAG_INVALID_BG
      : isOver
        ? '#F9FAFB'
        : 'var(--ng-surface-panel, #fff)';
  const sideBorder = validChrome ? KANBAN_DRAG_VALID_BORDER : isOver ? '#98A2B3' : '#EAECF0';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        /* Fixed 280px — parity with workspace Kanban / Active Scrum (NG-757-P12). */
        width: 280,
        minWidth: 280,
        flexShrink: 0,
        /* Bound height to parent flex row so body can scroll (NG-757-P7). */
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
        opacity: showInvalid ? 0.55 : 1,
        transition: 'opacity 0.15s ease',
      }}
    >
      <div style={{ padding: '0 4px 10px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#111827' }}>{title}</div>
          {typeof childCount === 'number' ? (
            <span style={{ fontSize: 12, fontWeight: 700, color: '#667085' }}>
              {showTargets && dragSession?.statusHints?.length
                ? `${dragSession.statusHints.length} target${dragSession.statusHints.length === 1 ? '' : 's'}`
                : childCount}
            </span>
          ) : null}
        </div>
        {subtitle ? <div style={{ fontSize: 11, color: '#667085', marginTop: 2 }}>{subtitle}</div> : null}
      </div>

      <div
        ref={setNodeRef}
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          padding: 8,
          borderRadius: 10,
          /* Per-side borders — shorthand `border` would wipe accent top on isOver (NG-757-P6). */
          borderLeft: `1px solid ${sideBorder}`,
          borderRight: `1px solid ${sideBorder}`,
          borderBottom: `1px solid ${sideBorder}`,
          borderTop: accentColor
            ? `4px solid ${accentColor}`
            : `1px solid ${sideBorder}`,
          background: bodyBg,
          overflowY: 'auto',
          overflowX: 'hidden',
          transition: 'background 0.15s ease, border-color 0.15s ease',
        }}
      >
        {showTargets ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
            {(dragSession?.statusHints?.length ?? 0) > 0 ? (
              dragSession!.statusHints!.map((hint) => (
                <div
                  key={hint.id}
                  style={{
                    flex: 1,
                    minHeight: 56,
                    background: KANBAN_DRAG_ZONE_BG,
                    border: KANBAN_DRAG_ZONE_BORDER,
                    borderRadius: 6,
                    padding: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#344054', textAlign: 'center' }}>
                    {hint.name}
                  </div>
                  <div style={{ fontSize: 12, color: '#9CA3AF' }}>Drop here</div>
                </div>
              ))
            ) : (
              <div
                style={{
                  flex: 1,
                  minHeight: 72,
                  background: KANBAN_DRAG_ZONE_BG,
                  border: KANBAN_DRAG_ZONE_BORDER,
                  borderRadius: 6,
                  padding: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#344054',
                  textAlign: 'center',
                }}
              >
                Drop here
              </div>
            )}
            {dragSession?.hintNote ? (
              <div style={{ fontSize: 11, color: '#667085', textAlign: 'center' }}>{dragSession.hintNote}</div>
            ) : null}
          </div>
        ) : showInvalid ? (
          <div style={{ fontSize: 12, color: '#98A2B3', padding: 8, textAlign: 'center' }}>Not available</div>
        ) : isSource && hideCards ? (
          <div style={{ fontSize: 12, color: '#667085', padding: 8, textAlign: 'center' }}>Moving…</div>
        ) : isEmpty ? (
          <div style={{ fontSize: 12, color: '#667085', padding: 8, textAlign: 'center' }}>{emptyLabel}</div>
        ) : hideCards ? null : (
          children
        )}
        {!dragActive && hasMore && onLoadMore ? (
          <div style={{ paddingTop: 4, display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
            <ActionButton
              text={loadingMore ? 'Loading…' : 'Load more'}
              color="gray"
              enabled={!loadingMore}
              onClick={onLoadMore}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
