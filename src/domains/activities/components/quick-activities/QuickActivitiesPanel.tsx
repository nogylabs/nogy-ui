import type { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import ActivityQuickRow from './ActivityQuickRow';
import type { ActivityQuickItem } from './activityQuickTypes';

function CardShell({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        border: '1px solid #EAECF0',
        background: '#fff',
        borderRadius: 10,
        boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
      }}
    >
      {children}
    </div>
  );
}

export default function QuickActivitiesPanel({
  title,
  subtitle,
  viewAllHref = '/home/filters',
  viewAllLabel = 'View all',
  maxRows = 3,
  activities,
  emptyLabel = 'No activities yet.',
}: {
  title: string;
  subtitle?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
  maxRows?: number;
  activities: ActivityQuickItem[];
  emptyLabel?: string;
}) {
  const navigate = useNavigate();

  const sectionTitleStyle: CSSProperties = {
    fontSize: 14,
    fontWeight: 700,
    color: '#111827',
    marginBottom: 2,
  };

  const sectionSubtitleStyle: CSSProperties = {
    fontSize: 12,
    color: '#667085',
    marginBottom: 10,
  };

  const rows = activities.slice(0, Math.max(0, maxRows));

  return (
    <CardShell>
      <div style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={sectionTitleStyle}>{title}</div>
            {subtitle ? <div style={sectionSubtitleStyle}>{subtitle}</div> : null}
          </div>
          <button
            type="button"
            onClick={() => navigate(viewAllHref)}
            style={{
              border: '1px solid #D0D5DD',
              background: '#fff',
              borderRadius: 8,
              padding: '8px 10px',
              fontSize: 12,
              fontWeight: 800,
              color: '#344054',
              cursor: 'pointer',
              flexShrink: 0,
              whiteSpace: 'nowrap',
            }}
          >
            {viewAllLabel}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rows.length === 0 ? (
            <div style={{ fontSize: 13, color: '#667085' }}>{emptyLabel}</div>
          ) : (
            rows.map((a) => <ActivityQuickRow key={a.activityKey} item={a} />)
          )}
        </div>
      </div>
    </CardShell>
  );
}

