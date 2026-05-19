import { useDraggable } from '@dnd-kit/core';
import { AlertCircle, Bug, CheckSquare, FileText, GripVertical, MoreVertical } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { ScrumTask } from '../lib/scrum-types';
import { resolveUserAvatarSrc } from '../../../../shared/avatar/resolveUserAvatarSrc';
import { useUserAvatarObjectUrl } from '../../../../shared/avatar/useUserAvatarObjectUrl';

const priorityColor: Record<ScrumTask['priority'], string> = {
  low: '#64748B',
  medium: '#3B82F6',
  high: '#F59E0B',
  critical: '#EF4444',
};

const typeIcons = {
  feature: FileText,
  story: CheckSquare,
  task: CheckSquare,
  bug: Bug,
};

const typeColors: Record<ScrumTask['type'], string> = {
  feature: '#7C3AED',
  story: '#3B82F6',
  task: '#06B6D4',
  bug: '#EF4444',
};

type Props = {
  task: ScrumTask;
  selected: boolean;
  onToggleSelect: () => void;
  dragCount?: number;
  assigneeUserId?: string;
  assigneeEmail?: string;
};

export default function ScrumTaskCard({
  task,
  selected,
  onToggleSelect,
  dragCount = 1,
  assigneeUserId,
  assigneeEmail,
}: Props) {
  const TypeIcon = typeIcons[task.type];
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { taskId: task.id, sprintId: task.sprintId },
  });
  const blob = useUserAvatarObjectUrl(assigneeUserId ?? task.assigneeId, undefined);
  const avatarSrc =
    assigneeUserId ?? task.assigneeId
      ? resolveUserAvatarSrc({ userId: (assigneeUserId ?? task.assigneeId)!, avatarFileId: undefined }, blob)
      : null;
  const initials = task.assigneeName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2);

  const style: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
    border: `1px solid ${selected ? '#3B82F6' : '#EAECF0'}`,
    borderRadius: 8,
    background: selected ? '#EFF8FF' : task.done ? '#F0FDF4' : '#fff',
    cursor: 'grab',
    opacity: isDragging ? 0.55 : 1,
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    position: 'relative',
  };

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      {isDragging && dragCount > 1 && (
        <span
          style={{
            position: 'absolute',
            top: -8,
            right: -8,
            width: 22,
            height: 22,
            borderRadius: '50%',
            background: '#3B82F6',
            color: '#fff',
            fontSize: 11,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2,
          }}
        >
          {dragCount}
        </span>
      )}
      <input
        type="checkbox"
        checked={selected}
        onChange={(e) => {
          e.stopPropagation();
          onToggleSelect();
        }}
        onClick={(e) => e.stopPropagation()}
        style={{ flexShrink: 0 }}
      />
      <GripVertical size={14} color="#98A2B3" style={{ flexShrink: 0 }} />
      <TypeIcon size={16} color={typeColors[task.type]} style={{ flexShrink: 0 }} />
      <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#667085', flexShrink: 0 }}>{task.id}</span>
      <span
        style={{
          flex: 1,
          fontSize: 14,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          textDecoration: task.done ? 'line-through' : 'none',
          color: task.done ? '#667085' : '#101828',
        }}
      >
        {task.title}
      </span>
      <AlertCircle size={16} color={priorityColor[task.priority]} style={{ flexShrink: 0 }} />
      <span
        style={{
          fontSize: 12,
          flexShrink: 0,
          padding: '2px 8px',
          borderRadius: 4,
          border: '1px solid #EAECF0',
          background: '#F9FAFB',
        }}
      >
        {task.storyPoints}
      </span>
      <span style={{ flexShrink: 0 }} title={task.assigneeName} onClick={(e) => e.stopPropagation()}>
        {avatarSrc ? (
          <img src={avatarSrc} alt="" width={24} height={24} style={{ borderRadius: '50%', objectFit: 'cover', display: 'block' }} />
        ) : (
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              background: '#E4E7EC',
              fontSize: 10,
              fontWeight: 600,
              color: '#475467',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {initials}
          </span>
        )}
      </span>
      <button type="button" style={ghostBtn} onClick={(e) => e.stopPropagation()} aria-label="More">
        <MoreVertical size={14} color="#98A2B3" />
      </button>
    </div>
  );
}

const ghostBtn: CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 2,
  cursor: 'pointer',
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
};
