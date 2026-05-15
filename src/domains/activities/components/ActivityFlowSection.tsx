import { Replace } from 'lucide-react';
import StatusSelector from '../../../shared/components/StatusSelector';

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
  validStatuses?: StatusInfo[];
  movingStatus?: boolean;
  variant?: 'page' | 'modal';
  onMoveStatus?: (statusId: string) => void;
  onViewFlow: () => void;
}

export default function ActivityFlowSection({
  flow,
  currentStatus,
  validStatuses = [],
  movingStatus = false,
  variant = 'modal',
  onMoveStatus,
  onViewFlow,
}: ActivityFlowSectionProps) {
  const isPage = variant === 'page';
  const allStatuses = [currentStatus, ...validStatuses.filter((s) => s.id !== currentStatus.id)];

  return (
    <div style={sectionStyle}>
      <label style={labelStyle}>Workflow</label>
      <div style={isPage ? pageFlowContainerStyle : modalFlowContainerStyle}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <StatusSelector
            currentStatusId={currentStatus.id}
            allStatuses={allStatuses}
            validNextStatuses={validStatuses}
            disabled={!onMoveStatus || movingStatus || allStatuses.length <= 1}
            onChange={(nextStatusId) => onMoveStatus?.(nextStatusId)}
          />
          {!isPage && (
            <span style={{ fontSize: 13, color: '#667085' }}>
              {movingStatus ? 'Moving...' : `${flow.name} v${flow.currentVersion}`}
            </span>
          )}
        </div>
        <button
          onClick={onViewFlow}
          style={isPage ? pageButtonStyle : modalButtonStyle}
          title="View full workflow"
        >
          <Replace size={16} style={isPage ? { marginRight: 4 } : undefined} aria-hidden />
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
