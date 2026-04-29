import { GitBranch } from 'lucide-react';

interface FlowInfo {
  id: string;
  name: string;
  currentVersion: number;
}

interface StatusInfo {
  id: string;
  name: string;
  color?: string;
}

interface ActivityFlowSectionProps {
  flow: FlowInfo;
  currentStatus: StatusInfo;
  variant?: 'page' | 'modal';
  onViewFlow: () => void;
}

export default function ActivityFlowSection({
  flow,
  currentStatus,
  variant = 'modal',
  onViewFlow,
}: ActivityFlowSectionProps) {
  const isPage = variant === 'page';

  return (
    <div style={sectionStyle}>
      <label style={labelStyle}>Workflow</label>
      <div style={isPage ? pageFlowContainerStyle : modalFlowContainerStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              ...(isPage ? pageStatusBadgeStyle : modalStatusBadgeStyle),
              background: currentStatus.color || '#E5E7EB',
            }}
          >
            {currentStatus.name}
          </div>
          {!isPage && (
            <span style={{ fontSize: 13, color: '#667085' }}>
              {flow.name} v{flow.currentVersion}
            </span>
          )}
        </div>
        <button
          onClick={onViewFlow}
          style={isPage ? pageButtonStyle : modalButtonStyle}
          title="View full workflow"
        >
          <GitBranch size={16} style={isPage ? { marginRight: 4 } : undefined} />
          View Flow
        </button>
      </div>
    </div>
  );
}

const sectionStyle: React.CSSProperties = {
  marginBottom: 24,
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 500,
  color: '#344054',
  marginBottom: 8,
};

const pageFlowContainerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  padding: 16,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 6,
};

const modalFlowContainerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 16,
  padding: 12,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 6,
};

const pageStatusBadgeStyle: React.CSSProperties = {
  display: 'inline-block',
  padding: '6px 12px',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 500,
  color: '#fff',
};

const modalStatusBadgeStyle: React.CSSProperties = {
  display: 'inline-block',
  padding: '4px 8px',
  borderRadius: 4,
  fontSize: 12,
  fontWeight: 500,
  color: '#fff',
};

const pageButtonStyle: React.CSSProperties = {
  padding: '8px 16px',
  background: '#000',
  color: '#fff',
  border: 'none',
  borderRadius: 6,
  fontSize: 13,
  cursor: 'pointer',
};

const modalButtonStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 12px',
  background: '#000',
  color: '#fff',
  border: 'none',
  borderRadius: 6,
  fontSize: 13,
  cursor: 'pointer',
};
