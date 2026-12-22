import { activityHref } from '../../../shared/routing/readable-path';
import { AlertTriangle, ExternalLink, FileText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { RelationshipImpactActivity } from '../api/relationships-api';

type Props = {
  open: boolean;
  activityKey: string;
  workspaceId: string;
  directImpact: RelationshipImpactActivity[];
  indirectImpact: RelationshipImpactActivity[];
  onClose: () => void;
};

export default function ImpactExpanderPanel({
  open,
  activityKey,
  workspaceId,
  directImpact,
  indirectImpact,
  onClose,
}: Props) {
  const navigate = useNavigate();

  if (!open) return null;

  const openActivity = (item: RelationshipImpactActivity) => {
    navigate(activityHref(workspaceId, item.id, item.canonicalPath));
  };

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(event) => event.stopPropagation()}>
        <div style={headerStyle}>
          <div>
            <h3 style={titleStyle}>Impact Analysis</h3>
            <p style={subtitleStyle}>Activities currently reached from {activityKey} through blocking links.</p>
          </div>
          <button type="button" onClick={onClose} style={closeButtonStyle} aria-label="Close">
            ×
          </button>
        </div>

        <div style={statsGridStyle}>
          <StatCard label="Direct impact" value={directImpact.length} />
          <StatCard label="Indirect impact" value={indirectImpact.length} />
        </div>

        <div style={bodyStyle}>
          <ImpactList
            title="Direct impact"
            description={`These activities are directly blocked by ${activityKey}.`}
            items={directImpact}
            onOpen={openActivity}
          />
          <ImpactList
            title="Indirect impact"
            description={`These activities are reached later in the blocking chain from ${activityKey}.`}
            items={indirectImpact}
            onOpen={openActivity}
          />
        </div>
      </div>
    </div>
  );
}

function ImpactList({
  title,
  description,
  items,
  onOpen,
}: {
  title: string;
  description: string;
  items: RelationshipImpactActivity[];
  onOpen: (item: RelationshipImpactActivity) => void;
}) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#101828' }}>{title}</div>
        <div style={{ marginTop: 4, fontSize: 12, color: '#667085' }}>{description}</div>
      </div>
      {items.length === 0 ? (
        <div style={emptyStateStyle}>None.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpen(item)}
              style={rowStyle}
            >
              <span style={rowIconStyle}>
                <FileText size={15} color="#667085" />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={rowTitleStyle}>
                  <strong>{item.key}</strong> {item.title}
                </span>
                <span style={rowMetaStyle}>{item.workspaceName}</span>
              </span>
              <AlertTriangle size={14} color="#B54708" />
              <ExternalLink size={14} color="#98A2B3" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div style={statCardStyle}>
      <div style={{ fontSize: 24, fontWeight: 700, color: '#101828' }}>{value}</div>
      <div style={{ marginTop: 4, fontSize: 12, color: '#667085' }}>{label}</div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(16, 24, 40, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1200,
  padding: 16,
};

const modalStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: 820,
  maxHeight: '80vh',
  overflow: 'auto',
  background: '#FFFFFF',
  borderRadius: 12,
  boxShadow: '0 18px 48px rgba(16, 24, 40, 0.18)',
  padding: 24,
  display: 'flex',
  flexDirection: 'column',
  gap: 18,
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 12,
};

const titleStyle: React.CSSProperties = { margin: 0, fontSize: 18, fontWeight: 600, color: '#101828' };
const subtitleStyle: React.CSSProperties = { margin: '6px 0 0', fontSize: 13, color: '#667085' };

const closeButtonStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  color: '#667085',
  fontSize: 24,
  lineHeight: 1,
  cursor: 'pointer',
  padding: 0,
};

const statsGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 12,
};

const statCardStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 12,
  padding: 16,
  background: '#FFFFFF',
};

const bodyStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 20,
  alignItems: 'flex-start',
};

const emptyStateStyle: React.CSSProperties = {
  padding: 18,
  border: '1px dashed #D0D5DD',
  borderRadius: 10,
  fontSize: 13,
  color: '#667085',
  textAlign: 'center',
};

const rowStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  border: '1px solid #EAECF0',
  borderRadius: 10,
  background: '#FFFFFF',
  padding: '10px 12px',
  textAlign: 'left',
  cursor: 'pointer',
};

const rowIconStyle: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#F9FAFB',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const rowTitleStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  color: '#101828',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const rowMetaStyle: React.CSSProperties = {
  display: 'block',
  marginTop: 4,
  fontSize: 12,
  color: '#667085',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
