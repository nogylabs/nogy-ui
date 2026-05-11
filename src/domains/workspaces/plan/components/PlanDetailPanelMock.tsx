import type { CSSProperties } from 'react';
import { X } from 'lucide-react';
import type { PlanRoadmapActivity } from '../model/planView.types';
import ActionIconButton from '../../../../shared/components/ActionIconButton';

const panelStyle: CSSProperties = {
  width: '50%',
  minWidth: 360,
  borderLeft: '1px solid #EAECF0',
  background: '#FFFFFF',
  display: 'flex',
  flexDirection: 'column',
  flexShrink: 0,
  height: '100%',
  overflow: 'hidden',
};

const headerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '16px 20px',
  borderBottom: '1px solid #EAECF0',
};

const scrollStyle: CSSProperties = {
  flex: 1,
  overflow: 'auto',
  padding: 20,
};

const badge: CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  padding: '2px 8px',
  borderRadius: 6,
  border: '1px solid #EAECF0',
  textTransform: 'capitalize' as const,
};

export default function PlanDetailPanelMock({
  activity,
  onClose,
}: {
  activity: PlanRoadmapActivity;
  onClose: () => void;
}) {
  return (
    <div style={panelStyle}>
      <div style={headerStyle}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontFamily: 'monospace', color: '#1570EF', fontWeight: 700 }}>{activity.key}</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#101828', marginTop: 4 }}>{activity.name}</div>
        </div>
        <ActionIconButton icon={X} onClick={onClose} title="Close panel" size={20} />
      </div>
      <div style={scrollStyle}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <span style={badge}>{activity.type}</span>
          <span style={badge}>{activity.status}</span>
          <span style={badge}>{activity.priority}</span>
        </div>
        <div style={{ fontSize: 13, color: '#667085', lineHeight: 1.5 }}>
          <div>
            <strong style={{ color: '#344054' }}>Assignee:</strong> {activity.assignee}
          </div>
          <div style={{ marginTop: 8 }}>
            <strong style={{ color: '#344054' }}>Window:</strong>{' '}
            {activity.startDate.toLocaleDateString()} → {activity.endDate.toLocaleDateString()}
          </div>
          <div style={{ marginTop: 8 }}>
            <strong style={{ color: '#344054' }}>Progress:</strong> {activity.progress}%
          </div>
        </div>
        <p style={{ fontSize: 12, color: '#98A2B3', marginTop: 24 }}>
          Mock detail (NG-071 Phase A). Phase B wires <code>ActivityDetailPanel</code> / NGF-000.
        </p>
      </div>
    </div>
  );
}
