import type { CSSProperties } from 'react';
import LetterFaceBadge from '../../../../shared/avatar/LetterFaceBadge';
import UserFaceAvatar from '../../../../shared/avatar/UserFaceAvatar';
import type { ActivityQuickAssignee, ActivityQuickItem } from './activityQuickTypes';

export function formatRelativeTime(iso: string) {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const deltaMs = Date.now() - t;
  const sec = Math.round(deltaMs / 1000);
  if (sec < 45) return 'just now';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 36) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  if (day < 14) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function getStatusBadgeStyles(a: Pick<ActivityQuickItem, 'statusCategory' | 'completedAtIso'>) {
  if (a.completedAtIso) {
    return { bg: '#D1FAE5', fg: '#047857', border: '#34D399' };
  }

  const cat = (a.statusCategory || '').toUpperCase();
  if (cat === 'DONE') {
    return { bg: '#D1FAE5', fg: '#047857', border: '#34D399' };
  }
  if (cat === 'IN_PROGRESS') {
    return { bg: '#DBEAFE', fg: '#1D4ED8', border: '#60A5FA' };
  }
  if (cat === 'TODO' || cat === 'NEW') {
    return { bg: '#EEF2F7', fg: '#344054', border: '#D0D5DD' };
  }

  return { bg: '#F8FAFC', fg: '#111827', border: '#E4E7EC' };
}

const ASSIGNEE_AVATAR_IMG_STYLE: CSSProperties = {
  borderRadius: '50%',
  flexShrink: 0,
  display: 'block',
};

export function AssigneeAvatar({ assignee, size = 22 }: { assignee: ActivityQuickAssignee; size?: number }) {
  if (!assignee) {
    return <LetterFaceBadge letter="U" size={size} />;
  }

  return (
    <UserFaceAvatar
      userId={assignee.id}
      avatarFileId={assignee.avatarFileId}
      fullName={assignee.fullName}
      size={size}
      style={ASSIGNEE_AVATAR_IMG_STYLE}
    />
  );
}
