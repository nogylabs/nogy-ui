import { ChevronDown } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import ActivityActionsMenuItems from './ActivityActionsMenuItems';
import { activityActionsMenuPanelStyle } from './activity-actions-menu.constants';

type Props = {
  selectionCount: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClone?: () => void;
  onArchive?: () => void;
  cloneDisabled?: boolean;
  cloneDisabledTitle?: string;
};

/** Toolbar Actions ▾ — same Clone + Archive menu as row ⋮ (NG-715-P9). */
export default function ActivityActionsDropdown({
  selectionCount,
  open,
  onOpenChange,
  onClone,
  onArchive,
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
              cloneDisabled={cloneDisabled}
              cloneDisabledTitle={cloneDisabledTitle}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
