import { useDraggable } from '@dnd-kit/core';
import { GripVertical, MoreVertical } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import LucideGlyph from '../../../../shared/components/LucideGlyph';
import { UserSelectorMenu, type UserSelectorOption } from '../../../../shared/components/UserSelector';
import { resolveUserAvatarSrc } from '../../../../shared/avatar/resolveUserAvatarSrc';
import { useUserAvatarObjectUrl } from '../../../../shared/avatar/useUserAvatarObjectUrl';
import { patchActivity } from '../api/scrum-api';
import type { ScrumTask } from '../lib/scrum-types';

type Props = {
  task: ScrumTask;
  workspaceId: string;
  storyPointsFieldId: string | null;
  assigneePickerUsers: UserSelectorOption[];
  selected: boolean;
  onToggleSelect: () => void;
  onUpdated?: () => void;
  dragCount?: number;
  isDetailSelected?: boolean;
  onCardClick?: () => void;
  /** Metrics expand: same card chrome without checkbox, drag, or inline edits. */
  readOnly?: boolean;
};

export default function ScrumTaskCard({
  task,
  workspaceId,
  storyPointsFieldId,
  assigneePickerUsers,
  selected,
  onToggleSelect,
  onUpdated,
  dragCount = 1,
  isDetailSelected = false,
  onCardClick,
  readOnly = false,
}: Props) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { taskId: task.id, sprintId: task.sprintId },
    disabled: readOnly,
  });

  const [storyPoints, setStoryPoints] = useState(task.storyPoints);
  const [editingPoints, setEditingPoints] = useState(false);
  const [pointsDraft, setPointsDraft] = useState(String(task.storyPoints));
  const [assigneeId, setAssigneeId] = useState(task.assigneeId);
  const [showAssigneeMenu, setShowAssigneeMenu] = useState(false);
  const [saving, setSaving] = useState(false);
  const assigneeMenuRef = useRef<HTMLDivElement | null>(null);
  const pointsInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setStoryPoints(task.storyPoints);
    setPointsDraft(String(task.storyPoints));
    setAssigneeId(task.assigneeId);
  }, [task.storyPoints, task.assigneeId]);

  useEffect(() => {
    if (!showAssigneeMenu) return;
    const onDoc = (e: MouseEvent) => {
      if (assigneeMenuRef.current && !assigneeMenuRef.current.contains(e.target as Node)) {
        setShowAssigneeMenu(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [showAssigneeMenu]);

  useEffect(() => {
    if (editingPoints) pointsInputRef.current?.focus();
  }, [editingPoints]);

  const assigneeUser =
    assigneePickerUsers.find((u) => u.id === assigneeId) ??
    (assigneeId
      ? {
          id: assigneeId,
          email: '',
          fullName: task.assigneeName,
        }
      : undefined);
  const blob = useUserAvatarObjectUrl(assigneeUser?.id, assigneeUser?.avatarFileId ?? undefined);
  const avatarSrc = assigneeUser
    ? resolveUserAvatarSrc(
        { userId: assigneeUser.id, avatarFileId: assigneeUser.avatarFileId ?? undefined },
        blob,
      )
    : null;
  const initials = (assigneeUser?.fullName || assigneeUser?.email || task.assigneeName || '?')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2);

  const activityUrl = `/workspaces/${workspaceId}/activities/${task.key}`;

  const saveStoryPoints = async () => {
    setEditingPoints(false);
    const parsed = pointsDraft.trim() === '' ? 0 : Number(pointsDraft);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setPointsDraft(String(storyPoints));
      return;
    }
    if (parsed === storyPoints) return;
    if (!storyPointsFieldId) return;

    setSaving(true);
    try {
      await patchActivity(task.id, { fieldUpdates: { [storyPointsFieldId]: parsed } });
      setStoryPoints(parsed);
      onUpdated?.();
    } catch (e) {
      console.error(e);
      setPointsDraft(String(storyPoints));
    } finally {
      setSaving(false);
    }
  };

  const saveAssignee = async (nextId: string | null) => {
    setShowAssigneeMenu(false);
    const normalized = nextId || undefined;
    if (normalized === assigneeId) return;
    setSaving(true);
    try {
      await patchActivity(task.id, { assigneeId: nextId });
      setAssigneeId(normalized);
      onUpdated?.();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const style: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
    border: `1px solid ${selected || isDetailSelected ? '#3B82F6' : '#EAECF0'}`,
    borderRadius: 8,
    background: selected || isDetailSelected ? '#EFF8FF' : task.done ? '#F0FDF4' : '#fff',
    cursor: readOnly ? 'default' : 'grab',
    opacity: isDragging ? 0.55 : 1,
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    position: 'relative',
  };

  return (
    <div ref={setNodeRef} style={style} {...(readOnly ? {} : { ...listeners, ...attributes })}>
      {isDragging && dragCount > 1 && (
        <span style={dragBadgeStyle}>{dragCount}</span>
      )}
      {!readOnly && (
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
      )}
      {!readOnly && <GripVertical size={14} color="#98A2B3" style={{ flexShrink: 0 }} />}
      <LucideGlyph
        name={task.activityTypeIcon}
        size={16}
        color={task.activityTypeColor}
        style={{ flexShrink: 0 }}
      />
      <a
        href={activityUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        style={{
          fontFamily: 'ui-monospace, monospace',
          fontSize: 12,
          fontWeight: 600,
          color: '#175CD3',
          flexShrink: 0,
          textDecoration: 'none',
        }}
        title="Open activity in new tab"
      >
        {task.key}
      </a>
      <span
        role={onCardClick ? 'button' : undefined}
        tabIndex={onCardClick ? 0 : undefined}
        onClick={
          onCardClick
            ? (e) => {
                e.stopPropagation();
                onCardClick();
              }
            : undefined
        }
        onKeyDown={
          onCardClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onCardClick();
                }
              }
            : undefined
        }
        style={{
          flex: 1,
          fontSize: 14,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          textDecoration: task.done ? 'line-through' : 'none',
          color: task.done ? '#667085' : '#101828',
          cursor: onCardClick ? 'pointer' : undefined,
        }}
      >
        {task.title}
      </span>
      {readOnly ? (
        <span style={pointsButtonStyle}>{storyPoints}</span>
      ) : editingPoints ? (
        <input
          ref={pointsInputRef}
          type="number"
          min={0}
          step={0.5}
          value={pointsDraft}
          disabled={saving}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setPointsDraft(e.target.value)}
          onBlur={() => void saveStoryPoints()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void saveStoryPoints();
            if (e.key === 'Escape') {
              setPointsDraft(String(storyPoints));
              setEditingPoints(false);
            }
          }}
          style={pointsInputStyle}
        />
      ) : (
        <button
          type="button"
          title="Edit story points"
          disabled={!storyPointsFieldId || saving}
          onClick={(e) => {
            e.stopPropagation();
            setPointsDraft(String(storyPoints));
            setEditingPoints(true);
          }}
          style={pointsButtonStyle}
        >
          {storyPoints}
        </button>
      )}
      <div ref={assigneeMenuRef} style={{ position: 'relative', flexShrink: 0 }}>
        {readOnly ? (
          avatarSrc ? (
            <img src={avatarSrc} alt="" width={24} height={24} style={{ borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <span style={avatarFallbackStyle}>{initials}</span>
          )
        ) : (
          <>
            <button
              type="button"
              title="Change assignee"
              disabled={saving}
              onClick={(e) => {
                e.stopPropagation();
                setShowAssigneeMenu((v) => !v);
              }}
              style={avatarButtonStyle}
            >
              {avatarSrc ? (
                <img src={avatarSrc} alt="" width={24} height={24} style={{ borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                <span style={avatarFallbackStyle}>{initials}</span>
              )}
            </button>
            {showAssigneeMenu && (
              <UserSelectorMenu
                users={assigneePickerUsers}
                value={assigneeId ?? null}
                onChange={(v) => void saveAssignee(typeof v === 'string' ? v : null)}
                allowClear
                disabled={saving}
                onRequestClose={() => setShowAssigneeMenu(false)}
                style={assigneePickerMenuStyle}
              />
            )}
          </>
        )}
      </div>
      {!readOnly && (
        <button type="button" style={ghostBtn} onClick={(e) => e.stopPropagation()} aria-label="More">
          <MoreVertical size={14} color="#98A2B3" />
        </button>
      )}
    </div>
  );
}

const dragBadgeStyle: CSSProperties = {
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
};

const pointsButtonStyle: CSSProperties = {
  fontSize: 12,
  flexShrink: 0,
  padding: '2px 8px',
  borderRadius: 4,
  border: '1px solid #EAECF0',
  background: '#F9FAFB',
  cursor: 'pointer',
  minWidth: 32,
};

const pointsInputStyle: CSSProperties = {
  width: 48,
  fontSize: 12,
  padding: '2px 6px',
  borderRadius: 4,
  border: '1px solid #3B82F6',
  flexShrink: 0,
};

const avatarButtonStyle: CSSProperties = {
  border: 'none',
  background: 'none',
  padding: 0,
  cursor: 'pointer',
  display: 'flex',
};

const avatarFallbackStyle: CSSProperties = {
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
};

const assigneePickerMenuStyle: CSSProperties = {
  top: 'calc(100% + 4px)',
  right: 0,
  left: 'auto',
  width: 260,
  minWidth: 240,
  zIndex: 30,
};

const ghostBtn: CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 2,
  cursor: 'pointer',
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
};
