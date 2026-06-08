import LucideGlyph from '../../../shared/components/LucideGlyph';
import PlanStatusChip from '../../../domains/workspaces/plan/components/PlanStatusChip';

export type InlineActivityReferenceCardProps = {
  keyLabel: string;
  title: string;
  statusName?: string;
  statusCategory?: string;
  statusColor?: string;
  activityTypeIcon?: string;
  activityTypeColor?: string;
  activityId?: string;
  workspaceId?: string;
  onClick?: () => void;
  /** When true, fills available width (block contexts). Default inline. */
  block?: boolean;
};

/**
 * Inline activity reference label — type icon, bold key, summary, status lozenge on one row.
 */
export default function InlineActivityReferenceCard({
  keyLabel,
  title,
  statusName,
  statusCategory,
  statusColor,
  activityTypeIcon,
  activityTypeColor,
  activityId,
  workspaceId,
  onClick,
  block = false,
}: InlineActivityReferenceCardProps) {
  const interactive = Boolean(onClick);
  const label = `${keyLabel}: ${title}`;

  return (
    <span
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      className={`nogira-inline-activity-ref${block ? ' nogira-inline-activity-ref--block' : ''}`}
      data-activity-id={activityId}
      data-workspace-id={workspaceId}
      onClick={onClick}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      title={label}
    >
      <span className="nogira-inline-activity-ref-icon" aria-hidden>
        <LucideGlyph
          name={activityTypeIcon}
          size={14}
          color={activityTypeColor || '#667085'}
        />
      </span>
      <span className="nogira-inline-activity-ref-text">
        <span className="nogira-inline-activity-ref-key">{keyLabel}</span>
        <span className="nogira-inline-activity-ref-sep">: </span>
        <span className="nogira-inline-activity-ref-title">{title}</span>
      </span>
      {statusName ? (
        <PlanStatusChip
          statusName={statusName}
          statusCategory={statusCategory}
          color={statusColor}
        />
      ) : null}
    </span>
  );
}
