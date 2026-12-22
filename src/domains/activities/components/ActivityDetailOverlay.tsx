import { useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import { useActivityDetailPanelWidth } from '../hooks/useActivityDetailPanelWidth';
import type { ActivityNavTarget } from '../lib/activity-nav-target';
import ActivityDetailPanel from './ActivityDetailPanel';
import ActivityDetailResizeHandle from './ActivityDetailResizeHandle';

/** Matches Layout desktop topbar row (`gridTemplateRows: '56px …'`). */
export const APP_SHELL_HEADER_OFFSET_PX = 56;

/** Below Topbar (1000); above board/page content; matches catalogue sheet band. */
const OVERLAY_Z_INDEX = 900;

type ActivityDetailOverlayProps = {
  activityId: string;
  onClose: () => void;
  onExpand?: (id: string, canonicalPath?: string) => void;
  /** Open another activity inside this same overlay without changing the URL (NGDEV-462). */
  onOpenRelatedActivity?: (target: ActivityNavTarget) => void;
  /** Scrum board context: show sprint membership in SPRINT field. */
  conversation?: React.ReactNode;
  boardId?: string;
};

/**
 * Non-modal right activity detail overlay (NGDEV-454).
 * Portals to document.body, anchored under the global header; does not reflow page content.
 */
export default function ActivityDetailOverlay({
  activityId,
  onClose,
  onExpand,
  onOpenRelatedActivity,
  conversation,
  boardId,
}: ActivityDetailOverlayProps) {
  const { widthPx, onWidthChange, onWidthCommit } = useActivityDetailPanelWidth();
  const handleClose = useCallback(() => onClose(), [onClose]);
  useCancelOnEscape(true, handleClose);

  return createPortal(
    <aside
      role="complementary"
      aria-label="Activity detail"
      data-testid="activity-detail-overlay"
      style={{
        position: 'fixed',
        top: APP_SHELL_HEADER_OFFSET_PX,
        right: 0,
        bottom: 0,
        width: widthPx,
        maxWidth: '100vw',
        zIndex: OVERLAY_Z_INDEX,
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        overflow: 'hidden',
        background: 'var(--ng-surface-panel, #fff)',
        borderLeft: '1px solid #EAECF0',
        boxShadow: '-8px 0 24px rgba(15, 23, 42, 0.12)',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <ActivityDetailResizeHandle
          widthPx={widthPx}
          onWidthChange={onWidthChange}
          onWidthCommit={onWidthCommit}
        />
        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <ActivityDetailPanel
            activityId={activityId}
            onClose={handleClose}
            onExpand={onExpand}
            onOpenRelatedActivity={onOpenRelatedActivity}
            boardId={boardId} conversation={conversation}
          />
        </div>
      </div>
    </aside>,
    document.body,
  );
}
