import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import {
  WIKI_SIDEBAR_WIDTH_DEFAULT,
  WIKI_SIDEBAR_WIDTH_KEYBOARD_STEP,
  WIKI_SIDEBAR_WIDTH_MAX,
  WIKI_SIDEBAR_WIDTH_MIN,
  clampWikiSidebarWidth,
} from '../lib/wiki-sidebar-width';

type Props = {
  widthPx: number;
  onWidthChange: (px: number) => void;
  onWidthCommit: (px: number) => void;
};

/**
 * NG-773-P7 — drag / keyboard resize for the desktop Wiki tree sidebar.
 * Live width updates stay local; `onWidthCommit` persists prefs (drag end / key settle / dblclick).
 */
export default function WikiSidebarResizeHandle({ widthPx, onWidthChange, onWidthCommit }: Props) {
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
    [onWidthCommit]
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
    const next = clampWikiSidebarWidth(drag.startWidth + (e.clientX - drag.startX));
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
    onWidthChange(WIKI_SIDEBAR_WIDTH_DEFAULT);
    onWidthCommit(WIKI_SIDEBAR_WIDTH_DEFAULT);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (e.key === 'ArrowLeft') {
      next = clampWikiSidebarWidth(latestWidthRef.current - WIKI_SIDEBAR_WIDTH_KEYBOARD_STEP);
    } else if (e.key === 'ArrowRight') {
      next = clampWikiSidebarWidth(latestWidthRef.current + WIKI_SIDEBAR_WIDTH_KEYBOARD_STEP);
    } else if (e.key === 'Home') {
      next = WIKI_SIDEBAR_WIDTH_MIN;
    } else if (e.key === 'End') {
      next = WIKI_SIDEBAR_WIDTH_MAX;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      next = WIKI_SIDEBAR_WIDTH_DEFAULT;
    }
    if (next == null) return;
    e.preventDefault();
    onWidthChange(next);
    scheduleKeyCommit(next);
  };

  return (
    <div
      className="wiki-sidebar-resize-handle"
      role="separator"
      aria-orientation="vertical"
      aria-valuemin={WIKI_SIDEBAR_WIDTH_MIN}
      aria-valuemax={WIKI_SIDEBAR_WIDTH_MAX}
      aria-valuenow={widthPx}
      aria-label="Resize wiki page tree"
      title="Drag to resize · double-click to reset"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
    />
  );
}
