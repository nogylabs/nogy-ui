import { createPortal } from 'react-dom';
import ActivityActionsMenuItems from './ActivityActionsMenuItems';
import { activityActionsMenuPanelStyle } from './activity-actions-menu.constants';

export { ARCHIVE_ITEM_COLOR } from './activity-actions-menu.constants';

type Props = {
  open: boolean;
  position: { top: number; left: number } | null;
  onClose: () => void;
  onMove?: () => void;
  onClone?: () => void;
  onArchive?: () => void;
  cloneDisabled?: boolean;
  cloneDisabledTitle?: string;
};

/** Row ⋮ portal menu — shares items with toolbar Actions (NG-715-P9 / NGB-065). */
export default function ActivityRowKebabMenu({
  open,
  position,
  onClose,
  onMove,
  onClone,
  onArchive,
  cloneDisabled = false,
  cloneDisabledTitle,
}: Props) {
  if (!open || !position) return null;

  return createPortal(
    <div
      style={{ ...activityActionsMenuPanelStyle, position: 'fixed', top: position.top, left: position.left, zIndex: 50 }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <ActivityActionsMenuItems
        onMove={
          onMove
            ? () => {
                onClose();
                onMove();
              }
            : undefined
        }
        onClone={
          onClone
            ? () => {
                onClose();
                onClone();
              }
            : undefined
        }
        onArchive={
          onArchive
            ? () => {
                onClose();
                onArchive();
              }
            : undefined
        }
        cloneDisabled={cloneDisabled}
        cloneDisabledTitle={cloneDisabledTitle}
      />
    </div>,
    document.body,
  );
}
