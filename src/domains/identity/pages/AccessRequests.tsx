import { useEffect, useState } from 'react';
import AccessRequestDetailModal from '../components/AccessRequestDetailModal';
import AccessRequestsTable from '../components/AccessRequestsTable';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';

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

export default function AccessRequests() {
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'DENIED' | 'EXPIRED'>('ALL');
  const [selectedRequest, setSelectedRequest] = useState<AccessRequest | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [decisionNotes, setDecisionNotes] = useState('');
  const [decisionStatus, setDecisionStatus] = useState<'APPROVED' | 'DENIED' | null>(null);
  const [decisionRole, setDecisionRole] = useState<'USER' | 'ADMIN' | 'SYSTEM_ADMIN'>('USER');
  const [deleteRequest, setDeleteRequest] = useState<AccessRequest | null>(null);

  useEffect(() => {
    fetchRequests();
  }, [statusFilter]);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const url = statusFilter === 'ALL' 
        ? `${base}/api/access-requests/admin`
        : `${base}/api/access-requests/admin?status=${statusFilter}`;
      const token = localStorage.getItem('token');
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      setRequests(data.requests || []);
    } catch (error) {
      console.error('Failed to fetch access requests:', error);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = (request: AccessRequest) => {
    setSelectedRequest(request);
    setDecisionStatus('APPROVED');
    setDecisionNotes('');
  };

  const handleDeny = (request: AccessRequest) => {
    setSelectedRequest(request);
    setDecisionStatus('DENIED');
    setDecisionNotes('');
  };

  const handleConfirmDecision = async () => {
    if (!selectedRequest || !decisionStatus) return;

    setActionLoading(selectedRequest.id);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/access-requests/admin/${selectedRequest.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          status: decisionStatus,
          notes: decisionNotes.trim() || null,
          role: decisionStatus === 'APPROVED' ? decisionRole : undefined,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        alert(data.message || 'Failed to update request');
        return;
      }

      await fetchRequests();
      setSelectedRequest(null);
      setDecisionStatus(null);
      setDecisionNotes('');
      setDecisionRole('USER');
    } catch (error) {
      console.error('Failed to update request:', error);
      alert('Failed to update request');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (request: AccessRequest) => {
    setDeleteRequest(request);
  };

  const confirmDelete = async () => {
    if (!deleteRequest) return;
    setActionLoading(deleteRequest.id);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/access-requests/admin/${deleteRequest.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const data = await response.json();
        alert(data.message || 'Failed to delete request');
        return;
      }

      await fetchRequests();
      setDeleteRequest(null);
    } catch (error) {
      console.error('Failed to delete request:', error);
      alert('Failed to delete request');
    } finally {
      setActionLoading(null);
    }
  };

  const filteredRequests = requests;

  return (
    <div style={container}>
      <div style={header}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Access Requests</h1>
        <div style={filterGroup}>
          {(['ALL', 'PENDING', 'APPROVED', 'DENIED', 'EXPIRED'] as const).map(filter => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter)}
              style={{
                ...filterButton,
                ...(statusFilter === filter ? activeFilterButton : {}),
              }}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={loadingStyle}>Loading...</div>
      ) : filteredRequests.length === 0 ? (
        <div style={emptyStyle}>No access requests found</div>
      ) : (
        <AccessRequestsTable
          requests={filteredRequests}
          actionLoading={actionLoading}
          onApprove={handleApprove}
          onDeny={handleDeny}
          onDelete={handleDelete}
          onViewDetail={(request) => setSelectedRequest(request)}
        />
      )}

      {selectedRequest && (
        <AccessRequestDetailModal
          request={selectedRequest}
          decisionStatus={decisionStatus}
          decisionNotes={decisionNotes}
          decisionRole={decisionRole}
          actionLoading={actionLoading}
          onClose={() => {
            setSelectedRequest(null);
            setDecisionStatus(null);
            setDecisionNotes('');
          }}
          onSetApprove={() => {
            setDecisionStatus('APPROVED');
            setDecisionNotes('');
          }}
          onSetDeny={() => {
            setDecisionStatus('DENIED');
            setDecisionNotes('');
          }}
          onConfirmDecision={handleConfirmDecision}
          onCancelDecision={() => {
            setDecisionStatus(null);
            setDecisionNotes('');
          }}
          onDecisionNotesChange={setDecisionNotes}
          onDecisionRoleChange={setDecisionRole}
        />
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteRequest)}
        title="Delete access request"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Are you sure you want to delete the access request from <strong>{deleteRequest?.email}</strong>?
          </p>
        }
        itemLabel={deleteRequest?.email || ''}
        confirmLabel="Type the email to confirm:"
        confirmPlaceholder={deleteRequest?.email || ''}
        confirmButtonLabel="Delete request"
        loading={Boolean(actionLoading && deleteRequest && actionLoading === deleteRequest.id)}
        onCancel={() => setDeleteRequest(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

const container: React.CSSProperties = {
  padding: 24,
  maxWidth: 1400,
  margin: '0 auto',
};

const header: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 24,
};

const filterGroup: React.CSSProperties = {
  display: 'flex',
  gap: 8,
};

const filterButton: React.CSSProperties = {
  padding: '6px 12px',
  border: '1px solid #d1d5db',
  borderRadius: 6,
  background: 'white',
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 500,
};

const activeFilterButton: React.CSSProperties = {
  background: '#3b82f6',
  color: 'white',
  borderColor: '#3b82f6',
};

const loadingStyle: React.CSSProperties = {
  padding: 40,
  textAlign: 'center',
  color: '#6b7280',
};

const emptyStyle: React.CSSProperties = {
  padding: 40,
  textAlign: 'center',
  color: '#6b7280',
  background: 'white',
  borderRadius: 8,
  border: '1px solid #e5e7eb',
};
