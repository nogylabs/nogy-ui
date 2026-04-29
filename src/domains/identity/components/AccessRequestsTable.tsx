import { CheckCircle, XCircle, Trash2, ExternalLink } from 'lucide-react';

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

interface AccessRequestsTableProps {
  requests: AccessRequest[];
  actionLoading: string | null;
  onApprove: (request: AccessRequest) => void;
  onDeny: (request: AccessRequest) => void;
  onDelete: (request: AccessRequest) => void;
  onViewDetail: (request: AccessRequest) => void;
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

export default function AccessRequestsTable({
  requests,
  actionLoading,
  onApprove,
  onDeny,
  onDelete,
  onViewDetail,
}: AccessRequestsTableProps) {
  return (
    <div style={tableContainer}>
      <table style={table}>
        <thead>
          <tr>
            <th style={th}>Email</th>
            <th style={th}>Name</th>
            <th style={th}>Reason</th>
            <th style={th}>Status</th>
            <th style={th}>Requested</th>
            <th style={th}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {requests.map(request => (
            <tr key={request.id}>
              <td style={td}>{request.email}</td>
              <td style={td}>{request.fullName || '-'}</td>
              <td style={{ ...td, maxWidth: 300 }}>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {request.reason}
                </div>
              </td>
              <td style={td}>
                <span
                  style={{
                    ...statusBadge,
                    color: getStatusColor(request.status),
                    backgroundColor: getStatusBgColor(request.status),
                  }}
                >
                  {request.status}
                </span>
              </td>
              <td style={td}>{formatDate(request.requestedAt)}</td>
              <td style={td}>
                <div style={actionButtons}>
                  {request.status === 'PENDING' && (
                    <>
                      <button
                        onClick={() => onApprove(request)}
                        style={{ ...actionButton, ...approveButton }}
                        disabled={actionLoading !== null}
                      >
                        <CheckCircle size={16} />
                      </button>
                      <button
                        onClick={() => onDeny(request)}
                        style={{ ...actionButton, ...denyButton }}
                        disabled={actionLoading !== null}
                      >
                        <XCircle size={16} />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => onDelete(request)}
                    style={{ ...actionButton, ...deleteButton }}
                    disabled={actionLoading !== null}
                  >
                    <Trash2 size={16} />
                  </button>
                  <button
                    onClick={() => onViewDetail(request)}
                    style={{ ...actionButton, ...viewButton }}
                  >
                    <ExternalLink size={16} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const tableContainer: React.CSSProperties = {
  background: 'white',
  borderRadius: 8,
  overflow: 'hidden',
  border: '1px solid #e5e7eb',
};

const table: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
};

const th: React.CSSProperties = {
  padding: '12px 16px',
  textAlign: 'left',
  fontSize: 13,
  fontWeight: 600,
  color: '#374151',
  background: '#f9fafb',
  borderBottom: '1px solid #e5e7eb',
};

const td: React.CSSProperties = {
  padding: '12px 16px',
  fontSize: 14,
  color: '#111827',
  borderBottom: '1px solid #f3f4f6',
};

const statusBadge: React.CSSProperties = {
  padding: '4px 8px',
  borderRadius: 4,
  fontSize: 12,
  fontWeight: 500,
  textTransform: 'uppercase',
};

const actionButtons: React.CSSProperties = {
  display: 'flex',
  gap: 8,
};

const actionButton: React.CSSProperties = {
  padding: '6px',
  border: 'none',
  borderRadius: 6,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const approveButton: React.CSSProperties = {
  background: '#d1fae5',
  color: '#10b981',
};

const denyButton: React.CSSProperties = {
  background: '#fee2e2',
  color: '#ef4444',
};

const deleteButton: React.CSSProperties = {
  background: '#fee2e2',
  color: '#991b1b',
};

const viewButton: React.CSSProperties = {
  background: '#dbeafe',
  color: '#2563eb',
};
