import type { CSSProperties } from 'react';
import { MoreHorizontal } from 'lucide-react';
import StatusLabel from '../../../shared/components/StatusLabel';
import PriorityOptionLabel from '../../../shared/components/PriorityOptionLabel';
import { getLucideIconByName } from '../../../shared/lib/lucideIcon';
import { AssigneeAvatar } from './quick-activities/activityQuickPresentation';
import { activityRecencyEventLabel, formatActivityRecency, plainActivityPreview } from '../lib/formatActivityRecency';
import { useActivityCardGesture } from './useActivityCardGesture';
import type { MobileActivityCardModel } from './mobileActivityCardModel';

type Props = {
  activity: MobileActivityCardModel;
  showWorkspace: boolean;
  highlighted?: boolean;
  selecting?: boolean;
  selected?: boolean;
  revealed?: boolean;
  onOpen: (activity: MobileActivityCardModel) => void;
  onToggleSelect?: (activity: MobileActivityCardModel) => void;
  onLongPress?: (activity: MobileActivityCardModel) => void;
  onActions: (activity: MobileActivityCardModel) => void;
};

export default function MobileActivityCard({
  activity,
  showWorkspace,
  highlighted = false,
  selecting = false,
  selected = false,
  revealed = false,
  onOpen,
  onToggleSelect,
  onLongPress,
  onActions,
}: Props) {
  const preview = plainActivityPreview(activity.description);
  const recency = formatActivityRecency(activity.lastActivityAt || activity.createdAt);
  const TypeIcon = getLucideIconByName(activity.activityType?.icon);
  const priority = activity.priorityOption
    ? { label: activity.priorityOption.name, color: activity.priorityOption.color }
    : activity.priority
      ? { label: activity.priority.label, color: activity.priority.color }
      : null;
  const gesture = useActivityCardGesture({
    disabled: selecting,
    onOpen: () => onOpen(activity),
    onLongPress: () => onLongPress?.(activity),
    onRevealActions: () => onActions(activity),
  });

  return (
    <article
      style={{
        ...cardStyle,
        borderColor: highlighted || selected ? '#111827' : '#EAECF0',
        background: selected ? '#F9FAFB' : '#FFFFFF',
        transform: gesture.offsetX ? `translateX(${gesture.offsetX}px)` : undefined,
      }}
      {...gesture.handlers}
    >
      {revealed ? (
        <button type="button" style={revealStyle} onClick={(event) => { event.stopPropagation(); onActions(activity); }}>
          Actions
        </button>
      ) : null}
      <div style={rowStyle}>
        {selecting ? (
          <button
            type="button"
            aria-pressed={selected}
            aria-label={selected ? `Deselect ${activity.key}` : `Select ${activity.key}`}
            style={checkStyle}
            onClick={(event) => {
              event.stopPropagation();
              onToggleSelect?.(activity);
            }}
          >
            {selected ? '✓' : ''}
          </button>
        ) : null}
        {TypeIcon ? <TypeIcon size={16} color={activity.activityType?.color || '#344054'} aria-hidden /> : null}
        <span style={metaStyle}>{activity.key}</span>
        {showWorkspace && activity.workspace?.name ? <span style={metaStyle}>{activity.workspace.name}</span> : null}
        <span style={{ ...metaStyle, marginLeft: 'auto' }} title={recency.title}>
          {activityRecencyEventLabel(activity.lastActivityType)} {recency.label}
        </span>
      </div>
      <div style={summaryStyle}>{activity.summary}</div>
      {preview ? <div style={previewStyle}>{preview}</div> : null}
      <div style={footerStyle}>
        {priority ? <PriorityOptionLabel label={priority.label} color={priority.color} size={14} /> : <span />}
        <StatusLabel
          statusName={activity.currentStatus.name}
          statusCategory={activity.currentStatus.category}
          color={activity.currentStatus.color}
          size="chip"
        />
        <span style={avatarHitStyle} aria-hidden>
          <AssigneeAvatar
            assignee={
              activity.assignee
                ? {
                    id: activity.assignee.id,
                    email: activity.assignee.email,
                    fullName: activity.assignee.fullName ?? null,
                    avatarFileId: activity.assignee.avatarFileId,
                  }
                : null
            }
            size={27}
          />
        </span>
        <button
          type="button"
          aria-label={`Actions for ${activity.key}`}
          style={iconButtonStyle}
          onClick={(event) => {
            event.stopPropagation();
            onActions(activity);
          }}
        >
          <MoreHorizontal size={18} />
        </button>
      </div>
    </article>
  );
}

const cardStyle: CSSProperties = {
  position: 'relative',
  width: '100%',
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 12,
  boxSizing: 'border-box',
  touchAction: 'pan-y',
  background: '#fff',
};

const rowStyle: CSSProperties = { minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 };
const metaStyle: CSSProperties = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  color: '#475467',
  fontSize: 12,
};
const summaryStyle: CSSProperties = {
  color: '#101828',
  fontSize: 14,
  lineHeight: 1.35,
  fontWeight: 700,
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};
const previewStyle: CSSProperties = {
  color: '#667085',
  fontSize: 13,
  lineHeight: 1.4,
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};
const footerStyle: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 };
const avatarHitStyle: CSSProperties = {
  marginLeft: 'auto',
  width: 44,
  height: 44,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};
const iconButtonStyle: CSSProperties = {
  width: 44,
  height: 44,
  border: 0,
  background: 'transparent',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};
const checkStyle: CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 6,
  border: '1px solid #D0D5DD',
  background: '#fff',
};
const revealStyle: CSSProperties = {
  position: 'absolute',
  right: 8,
  top: 8,
  minHeight: 44,
  padding: '0 12px',
  borderRadius: 8,
  border: '1px solid #D0D5DD',
  background: '#111827',
  color: '#fff',
};
