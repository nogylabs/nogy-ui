import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import * as LucideIcons from 'lucide-react';
import { resolveUserAvatarSrc } from '../../../../shared/avatar/resolveUserAvatarSrc';
import { useUserAvatarObjectUrl } from '../../../../shared/avatar/useUserAvatarObjectUrl';

type Activity = {
  id: string;
  key: string;
  summary: string;
  activityType: {
    key: string;
    name: string;
    icon?: string;
    color?: string;
  };
  currentStatus: {
    id: string;
    key: string;
    name: string;
    color?: string;
    category: string;
  };
  assignee?: {
    id: string;
    email: string;
    fullName?: string;
    avatarFileId?: string | null;
  } | null;
  priority?: number | null;
};

function AssigneeAvatar({
  assignee,
}: {
  assignee: NonNullable<Activity['assignee']>;
}) {
  const blob = useUserAvatarObjectUrl(assignee.id, assignee.avatarFileId ?? undefined);
  const src = resolveUserAvatarSrc(
    { userId: assignee.id, avatarFileId: assignee.avatarFileId ?? undefined },
    blob,
  );
  return (
    <img
      src={src}
      alt=""
      width={20}
      height={20}
      style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
    />
  );
}

const renderIcon = (iconName?: string, size = 16, color?: string) => {
  if (!iconName) return null;
  const IconComponent = (LucideIcons as any)[iconName];
  if (!IconComponent) return null;
  return <IconComponent size={size} color={color || 'currentColor'} />;
};

/** Palette aligned to `example/NoGiraSample (2)/KanbanBoard.tsx` priority badges. */
function priorityPill(priority?: number | null): { label: string; background: string; text: string; border: string } {
  if (priority == null || priority === 0) {
    return { label: 'None', background: '#F3F4F6', text: '#4B5563', border: '#D1D5DB' };
  }
  if (priority === 1) {
    return { label: 'Critical', background: '#FEE2E2', text: '#B91C1C', border: '#FECACA' };
  }
  if (priority === 2) {
    return { label: 'High', background: '#FFEDD5', text: '#C2410C', border: '#FDBA74' };
  }
  if (priority <= 4) {
    return { label: 'Medium', background: '#DBEAFE', text: '#1D4ED8', border: '#93C5FD' };
  }
  return { label: 'Low', background: '#F3F4F6', text: '#374151', border: '#D1D5DB' };
}

function activityIsDoneLike(activity: Activity): boolean {
  const cat = (activity.currentStatus.category || '').trim().toUpperCase();
  if (cat === 'DONE') return true;
  const k = (activity.currentStatus.key || '').trim().toUpperCase();
  return k === 'DONE' || k === 'COMPLETED' || k === 'CLOSED' || k === 'RESOLVED';
}

export default function ActivityCard({
  activity,
  onClick,
  isSelected,
  /** When every status mapped to this Kanban column is DONE (workspace metadata), tint even if activity payload omits/wrong category. */
  doneColumnTint,
  showCheckbox,
  checked,
  onCheckboxChange,
  rankDropPosition,
}: {
  activity: Activity;
  onClick?: () => void;
  /** Detail panel open for this card (split view) */
  isSelected?: boolean;
  doneColumnTint?: boolean;
  showCheckbox?: boolean;
  checked?: boolean;
  onCheckboxChange?: (next: boolean) => void;
  /** Same-column rank drop line (matches /activities table indicator). */
  rankDropPosition?: 'before' | 'after' | null;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: activity.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: onClick ? 'pointer' : 'grab',
  };

  const doneLike = activityIsDoneLike(activity) || Boolean(doneColumnTint);
  const baseBg = doneLike ? 'rgb(241 255 240)' : '#fff';
  const pill = priorityPill(activity.priority);

  const cardStyle: React.CSSProperties = {
    ...style,
    background: baseBg,
    border: isSelected ? '2px solid #111827' : '1px solid #EAECF0',
    ...(rankDropPosition === 'before' ? { borderTop: '2px solid #111827' } : {}),
    ...(rankDropPosition === 'after' ? { borderBottom: '2px solid #111827' } : {}),
    borderRadius: '6px',
    padding: '12px',
    height: '120px',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: isSelected ? '0 0 0 1px #111827' : '0 1px 2px rgba(0,0,0,0.05)',
    transition: 'box-shadow 0.2s, border-color 0.2s',
  };

  return (
    <div
      ref={setNodeRef}
      style={cardStyle}
      {...listeners}
      {...attributes}
      onClick={onClick}
      onMouseDown={(e) => {
        if (e.button === 0 && e.detail === 1) {
          e.stopPropagation();
        }
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)';
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 8,
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 12,
            color: '#667085',
            minWidth: 0,
            flex: 1,
          }}
        >
          {showCheckbox ? (
            <input
              type="checkbox"
              checked={Boolean(checked)}
              onChange={(e) => {
                e.stopPropagation();
                onCheckboxChange?.(e.target.checked);
              }}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={`Select ${activity.key}`}
              style={{ flexShrink: 0, cursor: 'pointer' }}
            />
          ) : null}
          {renderIcon(activity.activityType.icon, 14, activity.activityType.color)}
          <span style={{ fontWeight: 600, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {activity.key}
          </span>
        </div>
        <span
          title="Priority"
          style={{
            display: 'inline-block',
            flexShrink: 0,
            padding: '4px 10px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 500,
            background: pill.background,
            color: pill.text,
            border: `1px solid ${pill.border}99`,
            maxWidth: 110,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            verticalAlign: 'middle',
          }}
        >
          {pill.label}
        </span>
      </div>

      <div
        style={{
          flex: 1,
          fontSize: '14px',
          color: '#111827',
          lineHeight: '1.4',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          marginBottom: '8px',
        }}
      >
        {activity.summary}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {activity.assignee ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              color: '#667085',
            }}
          >
            <AssigneeAvatar assignee={activity.assignee} />
            <span
              style={{
                maxWidth: '100px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {activity.assignee.fullName || activity.assignee.email.split('@')[0]}
            </span>
          </div>
        ) : (
          <div style={{ fontSize: '12px', color: '#9CA3AF' }}>Unassigned</div>
        )}
      </div>
    </div>
  );
}
