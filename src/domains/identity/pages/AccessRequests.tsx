import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle, Clock, Filter, Search, Timer, XCircle } from 'lucide-react';
import AccessRequestDetailModal from '../components/AccessRequestDetailModal';
import AccessRequestsTable from '../components/AccessRequestsTable';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import { useClientTablePage } from '../../../shared/components/settings/useClientTablePage';
import { showNotice } from '../../../shared/components/notice';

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

type StatusTab = 'ALL' | 'PENDING' | 'APPROVED' | 'DENIED' | 'EXPIRED';

export default function AccessRequests() {
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusTab>('PENDING');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<AccessRequest | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [decisionNotes, setDecisionNotes] = useState('');
  const [decisionStatus, setDecisionStatus] = useState<'APPROVED' | 'DENIED' | null>(null);
  const [decisionRole, setDecisionRole] = useState<'USER' | 'ADMIN' | 'SYSTEM_ADMIN'>('USER');
  const [deleteRequest, setDeleteRequest] = useState<AccessRequest | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ tone: 'success' | 'denied'; message: string } | null>(null);

  const fetchRequests = useCallback(async () => {
    try {
      setLoading(true);
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      // Load all statuses once so SegmentedTabs can show accurate counts (NGB-083).
      const response = await fetch(`${base}/api/access-requests/admin`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      setRequests(data.requests || []);
    } catch (error) {
      console.error('Failed to fetch access requests:', error);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);

  const searchedRequests = useMemo(() => {
    if (!searchQuery.trim()) return requests;
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((r) => {
      const email = (r.email || '').toLowerCase();
      const name = (r.fullName || '').toLowerCase();
      const reason = (r.reason || '').toLowerCase();
      const status = (r.status || '').toLowerCase();
      return email.includes(q) || name.includes(q) || reason.includes(q) || status.includes(q);
    });
  }, [requests, searchQuery]);

  const tabCounts = useMemo(
    () => ({
      ALL: searchedRequests.length,
      PENDING: searchedRequests.filter((r) => r.status === 'PENDING').length,
      APPROVED: searchedRequests.filter((r) => r.status === 'APPROVED').length,
      DENIED: searchedRequests.filter((r) => r.status === 'DENIED').length,
      EXPIRED: searchedRequests.filter((r) => r.status === 'EXPIRED').length,
    }),
    [searchedRequests],
  );

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'ALL') return searchedRequests;
    return searchedRequests.filter((r) => r.status === statusFilter);
  }, [searchedRequests, statusFilter]);

  const pager = useClientTablePage(filteredRequests);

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
        showNotice({ variant: 'warning', message: data.message || 'Failed to update request' });
        return;
      }

      setActionFeedback({
        tone: decisionStatus === 'APPROVED' ? 'success' : 'denied',
        message:
          decisionStatus === 'APPROVED'
            ? 'Request approved. The requester will receive an email with next steps (including account activation when SMTP is enabled).'
            : 'Request rejected. The requester will be notified by email.',
      });
      window.setTimeout(() => setActionFeedback(null), 10000);

      await fetchRequests();
      setSelectedRequest(null);
      setDecisionStatus(null);
      setDecisionNotes('');
      setDecisionRole('USER');
    } catch (error) {
      console.error('Failed to update request:', error);
      showNotice({ variant: 'warning', message: 'Failed to update request' });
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
        showNotice({ variant: 'warning', message: data.message || 'Failed to delete request' });
        return;
      }

      await fetchRequests();
      setDeleteRequest(null);
    } catch (error) {
      console.error('Failed to delete request:', error);
      showNotice({ variant: 'warning', message: 'Failed to delete request' });
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading access requests...</div>;
  }

  return (
    <div>
      {actionFeedback ? (
        <div
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            borderRadius: 8,
            fontSize: 14,
            lineHeight: 1.45,
            border: `1px solid ${actionFeedback.tone === 'success' ? '#6ee7b7' : '#fecaca'}`,
            background: actionFeedback.tone === 'success' ? '#ecfdf5' : '#fef2f2',
            color: actionFeedback.tone === 'success' ? '#065f46' : '#991b1b',
          }}
        >
          {actionFeedback.message}
        </div>
      ) : null}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Access Requests</h2>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Review people who requested access to this NoGira instance. Approve to invite them, deny with an optional note,
        or delete stale requests.
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 520 }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }}
          />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by email, name, or reason..."
            style={searchInputStyle}
          />
        </div>
        <SettingsListControls
          rangeStart={pager.rangeStart}
          rangeEnd={pager.rangeEnd}
          total={pager.total}
          pageIndex={pager.pageIndex}
          totalPages={pager.totalPages}
          pageSize={pager.pageSize}
          onPageSizeChange={pager.setPageSize}
          canPrev={pager.canPrev}
          canNext={pager.canNext}
          onPrev={pager.goPrev}
          onNext={pager.goNext}
          leading={
            <SegmentedTabs<StatusTab>
              aria-label="Access request status"
              value={statusFilter}
              onChange={setStatusFilter}
              items={[
                { value: 'ALL', label: 'All', icon: Filter, count: tabCounts.ALL },
                { value: 'PENDING', label: 'Pending', icon: Clock, count: tabCounts.PENDING },
                { value: 'APPROVED', label: 'Approved', icon: CheckCircle, count: tabCounts.APPROVED },
                { value: 'DENIED', label: 'Denied', icon: XCircle, count: tabCounts.DENIED },
                { value: 'EXPIRED', label: 'Expired', icon: Timer, count: tabCounts.EXPIRED },
              ]}
            />
          }
        />
      </div>

      {filteredRequests.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          No access requests in this view. Try another tab or clear the search filter.
        </div>
      ) : (
        <AccessRequestsTable
          requests={pager.pageItems}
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

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px 10px 36px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
};
