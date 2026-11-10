import { CheckCircle, XCircle } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';

type AccessRequest = {
  id: string;
  email: string;
  fullName: string | null;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'DENIED' | 'EXPIRED';
  requestedAt: string;
  expiresAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  notes: string | null;
  reviewedByUser: {
    id: string;
    email: string;
    fullName: string | null;
  } | null;
};

interface AccessRequestDetailModalProps {
  request: AccessRequest;
  decisionStatus: 'APPROVED' | 'DENIED' | null;
  decisionNotes: string;
  decisionRole: 'USER' | 'ADMIN' | 'SYSTEM_ADMIN';
  actionLoading: string | null;
  onClose: () => void;
  onSetApprove: () => void;
  onSetDeny: () => void;
  onConfirmDecision: () => void;
  onCancelDecision: () => void;
  onDecisionNotesChange: (notes: string) => void;
  onDecisionRoleChange: (role: 'USER' | 'ADMIN' | 'SYSTEM_ADMIN') => void;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'PENDING': return '#f59e0b';
    case 'APPROVED': return '#10b981';
    case 'DENIED': return '#ef4444';
    case 'EXPIRED': return '#6b7280';
    default: return '#6b7280';
  }
};

const getStatusBgColor = (status: string) => {
  switch (status) {
    case 'PENDING': return '#fef3c7';
    case 'APPROVED': return '#d1fae5';
    case 'DENIED': return '#fee2e2';
    case 'EXPIRED': return '#f3f4f6';
    default: return '#f3f4f6';
  }
};

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function AccessRequestDetailModal({
  request,
  decisionStatus,
  decisionNotes,
  decisionRole,
  actionLoading,
  onClose,
  onSetApprove,
  onSetDeny,
  onConfirmDecision,
  onCancelDecision,
  onDecisionNotesChange,
  onDecisionRoleChange,
}: AccessRequestDetailModalProps) {
  return (
    <div style={modalOverlay} onClick={() => {
      if (!decisionStatus) {
        onClose();
      }
    }}>
      <div style={modal} onClick={e => e.stopPropagation()}>
        <div style={modalHeader}>
          <h2 style={{ margin: 0 }}>Access Request Details</h2>
          <button onClick={onClose} style={closeButton}>
            &times;
          </button>
        </div>
        <div style={modalBody}>
          <div style={detailRow}>
            <strong>Email:</strong> {request.email}
          </div>
          <div style={detailRow}>
            <strong>Name:</strong> {request.fullName || '-'}
          </div>
          <div style={detailRow}>
            <strong>Status:</strong>
            <span
              style={{
                ...statusBadge,
                marginLeft: 8,
                color: getStatusColor(request.status),
                backgroundColor: getStatusBgColor(request.status),
              }}
            >
              {request.status}
            </span>
          </div>
          <div style={detailRow}>
            <strong>Reason:</strong>
            <div style={{ marginTop: 8, padding: 12, background: '#f9fafb', borderRadius: 8, whiteSpace: 'pre-wrap' }}>
              {request.reason}
            </div>
          </div>
          <div style={detailRow}>
            <strong>Requested:</strong> {formatDate(request.requestedAt)}
          </div>
          {request.expiresAt && (
            <div style={detailRow}>
              <strong>Expires:</strong> {formatDate(request.expiresAt)}
            </div>
          )}
          {request.reviewedAt && (
            <>
              <div style={detailRow}>
                <strong>Reviewed:</strong> {formatDate(request.reviewedAt)}
              </div>
              {request.reviewedByUser && (
                <div style={detailRow}>
                  <strong>Reviewed by:</strong> {request.reviewedByUser.email}
                </div>
              )}
            </>
          )}
          {request.notes && (
            <div style={detailRow}>
              <strong>Notes:</strong>
              <div style={{ marginTop: 8, padding: 12, background: '#f9fafb', borderRadius: 8, whiteSpace: 'pre-wrap' }}>
                {request.notes}
              </div>
            </div>
          )}

          {request.status === 'PENDING' && !decisionStatus && (
            <div style={modalActions}>
              <ActionButton text="Approve" icon={CheckCircle} color="black" onClick={onSetApprove} />
              <ActionButton text="Deny" icon={XCircle} color="danger" onClick={onSetDeny} />
            </div>
          )}

          {decisionStatus && (
            <div style={{ marginTop: 24, padding: 16, background: '#f9fafb', borderRadius: 8 }}>
              <strong style={{ display: 'block', marginBottom: 8 }}>
                {decisionStatus === 'APPROVED' ? 'Approve request' : 'Reject request'}
              </strong>
              {decisionStatus === 'APPROVED' && (
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#344054', marginBottom: 6 }}>
                    Role
                  </label>
                  <select
                    value={decisionRole}
                    onChange={(e) => onDecisionRoleChange(e.target.value as any)}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14, outline: 'none', background: 'var(--ng-surface-panel, #fff)' }}
                  >
                    <option value="USER">User</option>
                    <option value="ADMIN">Admin</option>
                    <option value="SYSTEM_ADMIN">System Admin</option>
                  </select>
                </div>
              )}
              <textarea
                value={decisionNotes}
                onChange={e => onDecisionNotesChange(e.target.value)}
                placeholder="Optional notes..."
                style={{
                  width: '100%',
                  minHeight: 80,
                  padding: 8,
                  border: '1px solid #d1d5db',
                  borderRadius: 6,
                  fontSize: 14,
                  fontFamily: 'inherit',
                  resize: 'vertical',
                }}
              />
              <div style={decisionFooterActions}>
                <ActionButton
                  text="Close"
                  color="gray"
                  onClick={onCancelDecision}
                  enabled={actionLoading === null}
                />
                {decisionStatus === 'APPROVED' ? (
                  <ActionButton
                    text={actionLoading !== null ? 'Processing…' : 'Approve'}
                    color="black"
                    onClick={onConfirmDecision}
                    enabled={actionLoading === null}
                  />
                ) : (
                  <ActionButton
                    text={actionLoading !== null ? 'Processing…' : 'Reject'}
                    color="danger"
                    onClick={onConfirmDecision}
                    enabled={actionLoading === null}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const modalOverlay: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
};

const modal: React.CSSProperties = {
  background: 'white',
  borderRadius: 12,
  width: '90%',
  maxWidth: 600,
  maxHeight: '90vh',
  overflow: 'auto',
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
};

const modalHeader: React.CSSProperties = {
  padding: '20px 24px',
  borderBottom: '1px solid #e5e7eb',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const closeButton: React.CSSProperties = {
  background: 'none',
  border: 'none',
  fontSize: 24,
  cursor: 'pointer',
  color: '#6b7280',
  padding: 0,
  width: 32,
  height: 32,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const modalBody: React.CSSProperties = {
  padding: '24px',
};

const detailRow: React.CSSProperties = {
  marginBottom: 16,
};

const statusBadge: React.CSSProperties = {
  padding: '4px 8px',
  borderRadius: 4,
  fontSize: 12,
  fontWeight: 500,
  textTransform: 'uppercase',
};

const modalActions: React.CSSProperties = {
  display: 'flex',
  gap: 8,
  marginTop: 24,
  justifyContent: 'flex-end',
  flexWrap: 'wrap',
};

const decisionFooterActions: React.CSSProperties = {
  display: 'flex',
  gap: 8,
  marginTop: 12,
  justifyContent: 'flex-end',
  flexWrap: 'wrap',
};
