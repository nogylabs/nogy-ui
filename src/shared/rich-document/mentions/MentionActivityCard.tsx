import InlineActivityReferenceCard from './InlineActivityReferenceCard';

type Props = {
  keyLabel: string;
  title: string;
  status?: string;
  statusCategory?: string;
  statusColor?: string;
  priority?: string;
  workspaceId: string;
  activityId: string;
  workspaceName?: string;
  activityTypeIcon?: string;
  activityTypeColor?: string;
  activityTypeName?: string;
  onClick?: () => void;
};

/** @deprecated Prefer InlineActivityReferenceCard — kept for legacy block embeds. */
export default function MentionActivityCard({
  keyLabel,
  title,
  status,
  statusCategory,
  statusColor,
  workspaceId,
  activityId,
  activityTypeIcon,
  activityTypeColor,
  onClick,
}: Props) {
  return (
    <InlineActivityReferenceCard
      keyLabel={keyLabel}
      title={title}
      statusName={status}
      statusCategory={statusCategory}
      statusColor={statusColor}
      workspaceId={workspaceId}
      activityId={activityId}
      activityTypeIcon={activityTypeIcon}
      activityTypeColor={activityTypeColor}
      onClick={onClick}
      block
    />
  );
}
