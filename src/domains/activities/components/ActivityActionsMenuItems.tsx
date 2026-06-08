import { Archive, Copy } from 'lucide-react';
import {
  ARCHIVE_ITEM_COLOR,
  activityActionsMenuItemStyle,
} from './activity-actions-menu.constants';

type Props = {
  onClone?: () => void;
  onArchive?: () => void;
  cloneDisabled?: boolean;
  cloneDisabledTitle?: string;
};

/** Clone + Archive rows shared by toolbar Actions and row ⋮ menus (NG-715-P9). */
export default function ActivityActionsMenuItems({
  onClone,
  onArchive,
  cloneDisabled = false,
  cloneDisabledTitle,
}: Props) {
  return (
    <>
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
