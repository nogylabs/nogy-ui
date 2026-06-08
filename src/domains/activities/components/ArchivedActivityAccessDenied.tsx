import ArchivedElementRestrictedView from '../../../shared/components/ArchivedElementRestrictedView';

type Props = {
  activityKey?: string;
  workspaceId?: string;
  surface?: 'panel' | 'page' | 'modal';
  onClose?: () => void;
};

/** Activity detail when archived and caller lacks VIEW_ARCHIVE (NG-715-P15). */
export default function ArchivedActivityAccessDenied({
  activityKey,
  workspaceId,
  surface = 'page',
  onClose,
}: Props) {
  return (
    <ArchivedElementRestrictedView
      kind="activity"
      elementLabel={activityKey}
      workspaceId={workspaceId}
      surface={surface}
      onClose={onClose}
    />
  );
}
