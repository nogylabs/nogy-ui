import { Archive, Copy, FolderInput } from 'lucide-react';
import {
  ARCHIVE_ITEM_COLOR,
  activityActionsMenuItemStyle,
} from './activity-actions-menu.constants';

type Props = {
  onMove?: () => void;
  onClone?: () => void;
  onArchive?: () => void;
  moveDisabled?: boolean;
  moveDisabledTitle?: string;
  cloneDisabled?: boolean;
  cloneDisabledTitle?: string;
};

/** Move + Clone + Archive rows shared by toolbar Actions and row ⋮ menus (NG-715-P9 / NGB-065). */
export default function ActivityActionsMenuItems({
  onMove,
  onClone,
  onArchive,
  moveDisabled = false,
  moveDisabledTitle,
  cloneDisabled = false,
  cloneDisabledTitle,
}: Props) {
  return (
    <>
      {onMove ? (
        <button
          type="button"
          disabled={moveDisabled}
          title={moveDisabled ? moveDisabledTitle : 'Move to another workspace'}
          onClick={() => {
            if (moveDisabled) return;
            onMove();
          }}
          style={{
            ...activityActionsMenuItemStyle,
            opacity: moveDisabled ? 0.5 : 1,
            cursor: moveDisabled ? 'not-allowed' : 'pointer',
          }}
        >
          <FolderInput size={16} color="#667085" />
          Move
        </button>
      ) : null}
      {onClone ? (
        <button
          type="button"
          disabled={cloneDisabled}
          title={cloneDisabled ? cloneDisabledTitle : 'Clone activity'}
          onClick={() => {
            if (cloneDisabled) return;
            onClone();
          }}
          style={{
            ...activityActionsMenuItemStyle,
            opacity: cloneDisabled ? 0.5 : 1,
            cursor: cloneDisabled ? 'not-allowed' : 'pointer',
          }}
        >
          <Copy size={16} color="#667085" />
          Clone
        </button>
      ) : null}
      {onArchive ? (
        <button type="button" onClick={onArchive} style={activityActionsMenuItemStyle}>
          <Archive size={16} color={ARCHIVE_ITEM_COLOR} />
          <span style={{ color: ARCHIVE_ITEM_COLOR }}>Archive</span>
        </button>
      ) : null}
    </>
  );
}
