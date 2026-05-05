import ActivityDetailModal from './ActivityDetailModal';

type ActivityDetailPanelProps = {
  activityId: string;
  onClose: () => void;
  onExpand?: (key: string) => void;
};

/** Right-hand split detail surface (NG-059); reuses modal body with `presentation="panel"`. */
export default function ActivityDetailPanel({ activityId, onClose, onExpand }: ActivityDetailPanelProps) {
  return (
    <ActivityDetailModal
      activityId={activityId}
      onClose={onClose}
      onExpand={onExpand}
      presentation="panel"
    />
  );
}
