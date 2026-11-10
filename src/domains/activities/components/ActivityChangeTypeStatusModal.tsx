import StatusSelector from '../../../shared/components/StatusSelector';

export type TargetFlowStatus = {
  id: string;
  name: string;
  category?: string;
  color?: string;
};

type Props = {
  open: boolean;
  activityKey?: string;
  targetTypeName?: string;
  statuses: TargetFlowStatus[];
  initialStatusId?: string;
  saving?: boolean;
  onConfirm: (statusId: string) => void;
  onCancel: () => void;
};

export default function ActivityChangeTypeStatusModal({
  open,
  activityKey,
  targetTypeName,
  statuses,
  initialStatusId,
  saving = false,
  onConfirm,
  onCancel,
}: Props) {
  if (!open) return null;

  const currentId = initialStatusId && statuses.some((s) => s.id === initialStatusId)
    ? initialStatusId
    : statuses[0]?.id ?? '';

  return (
    <div style={overlayStyle} onClick={onCancel}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <h3 style={titleStyle}>Choose status for new type</h3>
        <p style={subtitleStyle}>
          {activityKey ? `${activityKey} → ` : ''}
          {targetTypeName ? `${targetTypeName}: ` : ''}
          pick a status in the target workflow (required when flows differ).
        </p>
        <StatusSelector
          currentStatusId={currentId}
          allStatuses={statuses}
          validNextStatuses={statuses}
          disabled={saving || statuses.length === 0}
          onChange={(nextId) => {
            if (nextId) onConfirm(nextId);
          }}
        />
        <div style={actionsStyle}>
          <button type="button" onClick={onCancel} style={cancelBtnStyle} disabled={saving}>
            Cancel
          </button>
        </div>
      </div>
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
  zIndex: 12000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: 'min(420px, 92vw)',
  boxShadow: '0 12px 32px rgba(16, 24, 40, 0.18)',
};

const titleStyle: React.CSSProperties = { margin: '0 0 8px', fontSize: 18, fontWeight: 600, color: '#111827' };
const subtitleStyle: React.CSSProperties = { margin: '0 0 16px', fontSize: 13, color: '#667085', lineHeight: 1.5 };
const actionsStyle: React.CSSProperties = { marginTop: 16, display: 'flex', justifyContent: 'flex-end' };
const cancelBtnStyle: React.CSSProperties = {
  padding: '8px 14px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
  fontSize: 13,
  cursor: 'pointer',
};
