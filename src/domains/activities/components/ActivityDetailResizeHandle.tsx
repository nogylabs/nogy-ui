import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import {
  ACTIVITY_DETAIL_PANEL_WIDTH_KEYBOARD_STEP,
  ACTIVITY_DETAIL_PANEL_WIDTH_MAX,
  ACTIVITY_DETAIL_PANEL_WIDTH_MIN,
  clampActivityDetailPanelWidth,
  defaultActivityDetailPanelWidthPx,
} from '../lib/activity-detail-panel-width';

type Props = {
  widthPx: number;
  onWidthChange: (px: number) => void;
  onWidthCommit: (px: number) => void;
};

/**
 * Drag / keyboard resize for the right-hand activity detail panel (NGDEV-403-P1).
 * Handle sits on the panel’s left edge; dragging left grows the panel.
 */
export default function ActivityDetailResizeHandle({ widthPx, onWidthChange, onWidthCommit }: Props) {
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const latestWidthRef = useRef(widthPx);
  latestWidthRef.current = widthPx;
  const keyCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleKeyCommit = useCallback(
    (px: number) => {
      if (keyCommitTimerRef.current) clearTimeout(keyCommitTimerRef.current);
      keyCommitTimerRef.current = setTimeout(() => {
        keyCommitTimerRef.current = null;
        onWidthCommit(px);
      }, 150);
    },
    [onWidthCommit],
  );

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startWidth: latestWidthRef.current };
    el.classList.add('is-dragging');
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    // Right panel: move pointer left → wider panel.
    const next = clampActivityDetailPanelWidth(drag.startWidth + (drag.startX - e.clientX));
    onWidthChange(next);
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    e.currentTarget.classList.remove('is-dragging');
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    onWidthCommit(latestWidthRef.current);
  };

  const onDoubleClick = () => {
    const reset = defaultActivityDetailPanelWidthPx();
    onWidthChange(reset);
    onWidthCommit(reset);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (e.key === 'ArrowLeft') {
      next = clampActivityDetailPanelWidth(latestWidthRef.current + ACTIVITY_DETAIL_PANEL_WIDTH_KEYBOARD_STEP);
    } else if (e.key === 'ArrowRight') {
      next = clampActivityDetailPanelWidth(latestWidthRef.current - ACTIVITY_DETAIL_PANEL_WIDTH_KEYBOARD_STEP);
    } else if (e.key === 'Home') {
      next = ACTIVITY_DETAIL_PANEL_WIDTH_MIN;
    } else if (e.key === 'End') {
      next = ACTIVITY_DETAIL_PANEL_WIDTH_MAX;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      next = defaultActivityDetailPanelWidthPx();
    }
    if (next == null) return;
    e.preventDefault();
    onWidthChange(next);
    scheduleKeyCommit(next);
  };

  return (
    <div
      className="activity-detail-resize-handle"
      role="separator"
      aria-orientation="vertical"
      aria-valuemin={ACTIVITY_DETAIL_PANEL_WIDTH_MIN}
      aria-valuemax={ACTIVITY_DETAIL_PANEL_WIDTH_MAX}
      aria-valuenow={widthPx}
      aria-label="Resize activity detail panel"
      title="Drag to resize · double-click to reset"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      style={handleStyle}
    />
  );
}

const handleStyle: React.CSSProperties = {
  position: 'absolute',
  left: 0,
  top: 0,
  bottom: 0,
  width: 6,
  marginLeft: -3,
  cursor: 'col-resize',
  zIndex: 5,
  touchAction: 'none',
};
