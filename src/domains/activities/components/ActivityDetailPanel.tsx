import ActivityDetailModal from './ActivityDetailModal';

type ActivityDetailPanelProps = {
  activityId: string;
  onClose: () => void;
  onExpand?: (key: string) => void;
  /** Scrum board context: show sprint membership in SPRINT field. */
  boardId?: string;
};

/** Right-hand split detail surface (NG-059); reuses modal body with `presentation="panel"`. */
export default function ActivityDetailPanel({ activityId, onClose, onExpand, boardId }: ActivityDetailPanelProps) {
  return (
    <ActivityDetailModal
      activityId={activityId}
      onClose={onClose}
      onExpand={onExpand}
      boardId={boardId}
      presentation="panel"
    />
  );
}
