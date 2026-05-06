import { Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AssigneeAvatar, formatRelativeTime, getStatusBadgeStyles } from './activityQuickPresentation';
import type { ActivityQuickItem } from './activityQuickTypes';

export default function ActivityQuickRow({ item }: { item: ActivityQuickItem }) {
  const navigate = useNavigate();
  const badge = getStatusBadgeStyles(item);

  return (
    <div
      onClick={() => navigate(`/activities/${item.activityKey}`)}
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
          <div style={{ fontSize: 13, fontWeight: 800, color: '#1D4ED8' }}>{item.activityKey}</div>
          <div
            style={{
              border: `1px solid ${badge.border}`,
              background: badge.bg,
              color: badge.fg,
              borderRadius: 999,
              padding: '2px 10px',
              fontSize: 12,
              fontWeight: 700,
              lineHeight: '18px',
              whiteSpace: 'nowrap',
            }}
          >
            {item.statusName}
          </div>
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

