import type { CSSProperties } from 'react';
import { ChevronDown, ChevronsDown, ChevronsUp, ChevronUp, Clock3, Minus } from 'lucide-react';
import StatusLabel from '../../../shared/components/StatusLabel';
import { formatLocalDateYmd } from '../lib/format-activity-date';
import { AssigneeAvatar } from './quick-activities/activityQuickPresentation';
import type { MobileActivityCardModel, MobileActivityPriority } from './mobileActivityCardModel';

type MobileActivityCardProps = {
  activity: MobileActivityCardModel;
  showWorkspace: boolean;
  highlighted?: boolean;
  onOpen: (activity: MobileActivityCardModel) => void;
};

function descriptionPreview(value: string | null | undefined): string {
  return (value || '').replace(/\s+/g, ' ').trim();
}

function PriorityMark({ priority }: { priority: MobileActivityPriority }) {
  const key = priority.key.toUpperCase();
  const Icon =
    key === 'HIGHEST' ? ChevronsUp : key === 'HIGH' ? ChevronUp : key === 'LOW' ? ChevronDown : key === 'LOWEST' ? ChevronsDown : Minus;
  return (
    <span title={priority.label} aria-label={`Priority ${priority.label}`} style={priorityStyle}>
      <Icon size={16} color={priority.color || '#667085'} />
    </span>
  );
}

export default function MobileActivityCard({ activity, showWorkspace, highlighted = false, onOpen }: MobileActivityCardProps) {
  const preview = descriptionPreview(activity.description);
  const created = activity.createdAt ? formatLocalDateYmd(activity.createdAt) : '';
  const workspaceName = showWorkspace ? activity.workspace?.name : '';

  return (
    <button
      type="button"
      onClick={() => onOpen(activity)}
      style={{
        ...cardStyle,
        borderColor: highlighted ? '#111827' : '#EAECF0',
        background: highlighted ? '#F9FAFB' : '#FFFFFF',
      }}
    >
      <span style={identityRowStyle}>
        {workspaceName ? <span style={footerTextStyle}>{workspaceName}</span> : null}
        <span style={footerTextStyle}>{activity.key}</span>
        {activity.priority ? <PriorityMark priority={activity.priority} /> : <span style={priorityStyle} />}
      </span>
      <span style={summaryStyle}>{activity.summary}</span>
      <span style={descriptionRowStyle}>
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
          size={36}
        />
        {preview ? <span style={previewStyle}>{preview}</span> : null}
      </span>
      <span style={footerRowStyle}>
        {created && created !== '-' ? (
          <span style={dateStyle}>
            <Clock3 size={14} aria-hidden />
            <span>{created}</span>
          </span>
        ) : null}
        <StatusLabel
          statusName={activity.currentStatus.name}
          statusCategory={activity.currentStatus.category}
          color={activity.currentStatus.color}
          size="chip"
        />
      </span>
    </button>
  );
}

const cardStyle: CSSProperties = {
  width: '100%',
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  gap: 6,
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 12,
  textAlign: 'left',
  cursor: 'pointer',
  boxSizing: 'border-box',
};

const footerTextStyle: CSSProperties = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  color: '#475467',
  fontSize: 12,
  lineHeight: 1.2,
  fontWeight: 400,
};

const identityRowStyle: CSSProperties = {
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
  gap: 8,
};

const priorityStyle: CSSProperties = {
  marginLeft: 'auto',
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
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
  overflowWrap: 'anywhere',
};

const descriptionRowStyle: CSSProperties = {
  minWidth: 0,
  display: 'flex',
  alignItems: 'flex-start',
  gap: 8,
};

const previewStyle: CSSProperties = {
  minWidth: 0,
  flex: 1,
  color: '#667085',
  fontSize: 13,
  lineHeight: 1.4,
  fontWeight: 400,
  display: '-webkit-box',
  WebkitLineClamp: 3,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  overflowWrap: 'anywhere',
};

const footerRowStyle: CSSProperties = {
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 8,
};

const dateStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  color: '#475467',
  fontSize: 12,
  lineHeight: 1.2,
};
