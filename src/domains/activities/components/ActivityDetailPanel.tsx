import type { ActivityNavTarget } from '../lib/activity-nav-target';
import ActivityDetailModal from './ActivityDetailModal';

type ActivityDetailPanelProps = {
  activityId: string;
  onClose: () => void;
  onExpand?: (id: string, canonicalPath?: string) => void;
  onOpenRelatedActivity?: (target: ActivityNavTarget) => void;
  /** Scrum board context: show sprint membership in SPRINT field. */
  conversation?: React.ReactNode;
  boardId?: string;
};

/** Right-hand split detail surface (NG-059); reuses modal body with `presentation="panel"`. */
export default function ActivityDetailPanel({
  activityId,
  onClose,
  onExpand,
  onOpenRelatedActivity,
  conversation,
  boardId,
}: ActivityDetailPanelProps) {
  return (
    <ActivityDetailModal
      activityId={activityId}
      onClose={onClose}
      onExpand={onExpand}
      onOpenRelatedActivity={onOpenRelatedActivity}
      boardId={boardId} conversation={conversation}
      presentation="panel"
    />
  );
}
