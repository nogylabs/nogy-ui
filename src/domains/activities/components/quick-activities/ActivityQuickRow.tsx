import { activityHref } from '../../../../shared/routing/readable-path';
import { Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AssigneeAvatar, formatRelativeTime } from './activityQuickPresentation';
import { ACTIVITY_KEY_TEXT_COLOR } from '../../lib/activityTableLayout';
import type { ActivityQuickItem } from './activityQuickTypes';
import StatusLabel from '../../../../shared/components/StatusLabel';

export default function ActivityQuickRow({ item }: { item: ActivityQuickItem }) {
  const navigate = useNavigate();

  return (
    <div
      onClick={() => navigate(item.activityId ? activityHref(item.workspaceId, item.activityId, item.canonicalPath) : `/activities/${item.activityKey}`)}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
        padding: 12,
        border: '1px solid #EAECF0',
        borderRadius: 10,
        cursor: 'pointer',
      }}
      role="button"
      tabIndex={0}
    >
      <AssigneeAvatar assignee={item.assignee ?? null} />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: ACTIVITY_KEY_TEXT_COLOR }}>{item.activityKey}</div>
          <StatusLabel statusName={item.statusName} statusCategory={item.statusCategory} />
        </div>
        <div
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: '#111827',
            marginBottom: 4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {item.title}
        </div>
        <div
          style={{
            fontSize: 12,
            color: '#667085',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {item.workspaceName}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, color: '#667085' }}>
        <Clock size={14} />
        <div style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{formatRelativeTime(item.updatedAtIso)}</div>
      </div>
    </div>
  );
}

