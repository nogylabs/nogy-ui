import { ChevronDown } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import ActivityActionsMenuItems from './ActivityActionsMenuItems';
import { activityActionsMenuPanelStyle } from './activity-actions-menu.constants';

type Props = {
  selectionCount: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMove?: () => void;
  onStatus?: () => void;
  onClone?: () => void;
  onArchive?: () => void;
  moveDisabled?: boolean;
  moveDisabledTitle?: string;
  statusDisabled?: boolean;
  statusDisabledTitle?: string;
  cloneDisabled?: boolean;
  cloneDisabledTitle?: string;
};

/** Toolbar Actions ▾ — Move + Status + Clone + Archive (NG-715-P9 / NGDEV-372-P6). */
export default function ActivityActionsDropdown({
  selectionCount,
  open,
  onOpenChange,
  onMove,
  onStatus,
  onClone,
  onArchive,
  moveDisabled,
  moveDisabledTitle,
  statusDisabled,
  statusDisabledTitle,
  cloneDisabled,
  cloneDisabledTitle,
}: Props) {
  const close = () => onOpenChange(false);

  return (
    <div style={{ position: 'relative' }}>
      <ActionButton
        text={selectionCount ? `Actions (${selectionCount})` : 'Actions'}
        icon={ChevronDown}
        color="gray"
        enabled={selectionCount > 0}
        onClick={() => onOpenChange(!open)}
        title="Bulk actions on selected activities"
      />
      {open && selectionCount > 0 ? (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 1000 }} onClick={close} />
          <div
            style={{
              ...activityActionsMenuPanelStyle,
              position: 'absolute',
              top: '100%',
              right: 0,
              marginTop: 8,
              zIndex: 1001,
            }}
          >
            <ActivityActionsMenuItems
              onMove={
                onMove
                  ? () => {
                      close();
                      onMove();
                    }
                  : undefined
              }
              onStatus={
                onStatus
                  ? () => {
                      close();
                      onStatus();
                    }
                  : undefined
              }
              onClone={
                onClone
                  ? () => {
                      close();
                      onClone();
                    }
                  : undefined
              }
              onArchive={
                onArchive
                  ? () => {
                      close();
                      onArchive();
                    }
                  : undefined
              }
              moveDisabled={moveDisabled}
              moveDisabledTitle={moveDisabledTitle}
              statusDisabled={statusDisabled}
              statusDisabledTitle={statusDisabledTitle}
              cloneDisabled={cloneDisabled}
              cloneDisabledTitle={cloneDisabledTitle}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
