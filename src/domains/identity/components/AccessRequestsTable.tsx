import { CheckCircle, XCircle, Trash2, ExternalLink } from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import {
  settingsCellStyle as cellStyle,
  settingsHeaderCellStyle as headerCellStyle,
  settingsHeaderRowStyle as headerRowStyle,
  settingsRowStyle as rowStyle,
  settingsTableContainerStyle as tableContainerStyle,
  settingsTableStyle as tableStyle,
} from '../../../shared/components/settings/settingsTableStyles';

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
    case 'PENDING':
      return '#B54708';
    case 'APPROVED':
      return '#027A48';
    case 'DENIED':
      return '#B42318';
    case 'EXPIRED':
      return '#475467';
    default:
      return '#475467';
  }
};

const getStatusBgColor = (status: string) => {
  switch (status) {
    case 'PENDING':
      return '#FFFAEB';
    case 'APPROVED':
      return '#ECFDF3';
    case 'DENIED':
      return '#FEF3F2';
    case 'EXPIRED':
      return '#F2F4F7';
    default:
      return '#F2F4F7';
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
    <div style={tableContainerStyle}>
      <table style={tableStyle}>
        <thead>
          <tr style={headerRowStyle}>
            <th style={headerCellStyle}>Email</th>
            <th style={headerCellStyle}>Name</th>
            <th style={headerCellStyle}>Reason</th>
            <th style={headerCellStyle}>Status</th>
            <th style={headerCellStyle}>Requested</th>
            <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => (
            <tr key={request.id} style={rowStyle}>
              <td style={cellStyle}>{request.email}</td>
              <td style={cellStyle}>{request.fullName || '—'}</td>
              <td style={{ ...cellStyle, maxWidth: 300 }}>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{request.reason}</div>
              </td>
              <td style={cellStyle}>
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
              <td style={cellStyle}>{formatDate(request.requestedAt)}</td>
              <td style={{ ...cellStyle, textAlign: 'right' }}>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  {request.status === 'PENDING' && (
                    <>
                      <ActionIconButton
                        icon={CheckCircle}
                        onClick={() => onApprove(request)}
                        title="Approve"
                        color="#10B981"
                        disabled={actionLoading !== null}
                      />
                      <ActionIconButton
                        icon={XCircle}
                        onClick={() => onDeny(request)}
                        title="Deny"
                        color="#F04438"
                        disabled={actionLoading !== null}
                      />
                    </>
                  )}
                  <ActionIconButton
                    icon={Trash2}
                    onClick={() => onDelete(request)}
                    title="Delete"
                    color="#B42318"
                    disabled={actionLoading !== null}
                  />
                  <ActionIconButton icon={ExternalLink} onClick={() => onViewDetail(request)} title="View detail" />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const statusBadge: React.CSSProperties = {
  padding: '4px 8px',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 500,
  textTransform: 'uppercase',
  display: 'inline-block',
};
