import { useCallback, useEffect, useState } from 'react';
import { Mail, Trash2 } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmActionModal from '../../../shared/components/ConfirmActionModal';

export type NotificationJobRow = {
  id: string;
  type: string;
  status: string;
  attempts: number;
  domainEventId: string | null;
  domainEventType: string | null;
  createdAt: string;
  completedAt: string | null;
  lastError: string | null;
  smtpMessageId: string | null;
  recipientPreview: string;
  subjectPreview: string;
};

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const PAGE_SIZE = 25;

const tableContainerStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 12,
  overflow: 'hidden',
  marginTop: 16,
};

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
};

const headerRowStyle: React.CSSProperties = {
  background: '#F9FAFB',
  borderBottom: '1px solid #EAECF0',
};

const headerCellStyle: React.CSSProperties = {
  padding: '12px 16px',
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textAlign: 'left',
};

const rowStyle: React.CSSProperties = {
  borderBottom: '1px solid #EAECF0',
};

const cellStyle: React.CSSProperties = {
  padding: '12px 16px',
  fontSize: 14,
  color: '#344054',
};

const badgeStyle: React.CSSProperties = {
  padding: '4px 10px',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 500,
  display: 'inline-block',
};

function statusBadge(status: string): React.CSSProperties {
  if (status === 'DONE') return { ...badgeStyle, background: '#ECFDF5', color: '#027A48' };
  if (status === 'FAILED') return { ...badgeStyle, background: '#FEF3F2', color: '#B42318' };
  if (status === 'PROCESSING') return { ...badgeStyle, background: '#EFF8FF', color: '#175CD3' };
  return { ...badgeStyle, background: '#F2F4F7', color: '#344054' };
}

export default function NotificationJobsSection({ isReadOnly }: { isReadOnly: boolean }) {
  const [jobs, setJobs] = useState<NotificationJobRow[]>([]);
  const [total, setTotal] = useState(0);
  const [failedTotal, setFailedTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [clearModal, setClearModal] = useState<null | { scope: 'failed' | 'all' }>(null);
  const [deleteJob, setDeleteJob] = useState<NotificationJobRow | null>(null);

  const fetchJobs = useCallback(async (pageNum: number) => {
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string | undefined;
    if (!base) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(
        `${base}/api/system/notifications/jobs?page=${pageNum}&pageSize=${PAGE_SIZE}`,
        { headers: authHeaders(), credentials: 'include' },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.error === 'string' ? data.error : 'Could not load delivery jobs');
        setJobs([]);
        setTotal(0);
        setFailedTotal(0);
        return;
      }
      setJobs(Array.isArray(data.jobs) ? data.jobs : []);
      setTotal(typeof data.total === 'number' ? data.total : 0);

      const failedRes = await fetch(
        `${base}/api/system/notifications/jobs?page=1&pageSize=1&status=FAILED`,
        { headers: authHeaders(), credentials: 'include' },
      );
      const failedData = await failedRes.json().catch(() => ({}));
      if (failedRes.ok && typeof failedData.total === 'number') {
        setFailedTotal(failedData.total);
      } else {
        setFailedTotal(0);
      }
    } catch (e) {
      console.error(e);
      setError('Network error');
      setJobs([]);
      setTotal(0);
      setFailedTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchJobs(page);
  }, [page, fetchJobs]);

  const retry = async (id: string) => {
    if (isReadOnly) return;
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string | undefined;
    if (!base) return;
    setBusy(true);
    try {
      const res = await fetch(`${base}/api/system/notifications/jobs/${id}/retry`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(typeof data?.error === 'string' ? data.error : 'Retry failed');
        return;
      }
      await fetchJobs(page);
    } catch (e) {
      console.error(e);
      alert('Network error');
    } finally {
      setBusy(false);
    }
  };

  const deleteOne = async (job: NotificationJobRow) => {
    if (isReadOnly) return;
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string | undefined;
    if (!base) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/system/notifications/jobs/${job.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.error === 'string' ? data.error : 'Delete failed');
        return;
      }
      setDeleteJob(null);
      await fetchJobs(page);
    } catch (e) {
      console.error(e);
      setError('Network error while deleting jobs');
    } finally {
      setBusy(false);
    }
  };

  const executeClearJobs = async (scope: 'failed' | 'all') => {
    if (isReadOnly) return;
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string | undefined;
    if (!base) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/system/notifications/jobs?scope=${scope}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.error === 'string' ? data.error : 'Delete failed');
        return;
      }
      setClearModal(null);
      setPage(1);
      await fetchJobs(1);
    } catch (e) {
      console.error(e);
      setError('Network error while deleting jobs');
    } finally {
      setBusy(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const clearModalWarnings =
    clearModal?.scope === 'all'
      ? [
          `You are about to permanently delete ${total} delivery job row(s) across all statuses (PENDING, PROCESSING, DONE, and FAILED).`,
          'This cannot be undone.',
        ]
      : [
          `You are about to permanently delete ${failedTotal} delivery job row(s) with status FAILED.`,
          'Jobs in other statuses are not affected.',
        ];

  return (
    <div style={{ marginBottom: 32, padding: 20, border: '1px solid #EAECF0', borderRadius: 12, background: '#fff' }}>
      <ConfirmActionModal
        open={deleteJob !== null}
        title="Delete this delivery?"
        message={
          deleteJob ? (
            <p style={{ margin: '12px 0 0' }}>
              This removes the <strong>{deleteJob.domainEventType || 'delivery'}</strong> job
              {deleteJob.recipientPreview ? <> to <strong>{deleteJob.recipientPreview}</strong></> : null}.
            </p>
          ) : null
        }
        warningBullets={['This cannot be undone.']}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        loading={busy}
        onCancel={() => !busy && setDeleteJob(null)}
        onConfirm={() => deleteJob && void deleteOne(deleteJob)}
      />
      <ConfirmActionModal
        open={clearModal !== null}
        title={
          clearModal === null ? '' : clearModal.scope === 'all' ? 'Clear all delivery jobs?' : 'Clear failed delivery jobs?'
        }
        message={
          clearModal === null ? null : clearModal.scope === 'all' ? (
            <p style={{ margin: '12px 0 0' }}>
              This removes <strong>every</strong> row in the outbound delivery job queue for this instance.
            </p>
          ) : (
            <p style={{ margin: '12px 0 0' }}>
              This removes only jobs that already ended in <strong>FAILED</strong> (for example after SMTP errors).
            </p>
          )
        }
        warningBullets={clearModal ? clearModalWarnings : []}
        confirmLabel={clearModal === null ? 'Confirm' : clearModal.scope === 'all' ? 'Clear all' : 'Clear failed'}
        cancelLabel="Cancel"
        loading={busy}
        onCancel={() => !busy && setClearModal(null)}
        onConfirm={() => clearModal && void executeClearJobs(clearModal.scope)}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 8 }}>
        <h3 style={{ fontSize: 16, fontWeight: 600, color: '#344054', margin: 0 }}>Outbound delivery jobs</h3>
        {!isReadOnly ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <ActionButton
              text={busy ? '…' : 'Clear failed'}
              color="gray"
              onClick={() => setClearModal({ scope: 'failed' })}
              enabled={!busy}
            />
            <ActionButton
              text={busy ? '…' : 'Clear all'}
              color="black"
              onClick={() => setClearModal({ scope: 'all' })}
              enabled={!busy}
            />
          </div>
        ) : null}
      </div>
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 8 }}>
        Rows are <strong>delivery jobs</strong> (worker queue). Only mail that went through{' '}
        <code>DomainEvent</code> → <code>NotificationJob</code> appears here — legacy inline sends stay off this list until
        migrated.
      </p>
      {error ? (
        <p style={{ color: '#B42318', marginBottom: 8 }} role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p style={{ color: '#667085' }}>Loading jobs…</p>
      ) : jobs.length === 0 ? (
        <p style={{ padding: 24, textAlign: 'center', color: '#667085' }}>No delivery jobs yet. Try a board share or the pipeline test.</p>
      ) : (
        <>
          <div style={tableContainerStyle}>
            <table style={tableStyle}>
              <thead>
                <tr style={headerRowStyle}>
                  <th style={headerCellStyle}>Created</th>
                  <th style={headerCellStyle}>Status</th>
                  <th style={headerCellStyle}>Event</th>
                  <th style={headerCellStyle}>To</th>
                  <th style={{ ...headerCellStyle, maxWidth: 200 }}>Subject</th>
                  <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id} style={rowStyle}>
                    <td style={cellStyle}>{new Date(j.createdAt).toLocaleString()}</td>
                    <td style={cellStyle}>
                      <span style={statusBadge(j.status)} title={j.smtpMessageId || j.lastError || undefined}>{j.status}</span>
                    </td>
                    <td style={cellStyle}>
                      <span style={{ fontSize: 12, color: '#667085' }}>{j.domainEventType || '—'}</span>
                    </td>
                    <td style={cellStyle}>{j.recipientPreview || '—'}</td>
                    <td style={{ ...cellStyle, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={j.subjectPreview}>
                      {j.subjectPreview || '—'}
                    </td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        {!isReadOnly && j.status === 'FAILED' ? (
                          <ActionIconButton
                            icon={Mail}
                            onClick={() => void retry(j.id)}
                            title="Send again"
                            color="#175CD3"
                            disabled={busy}
                          />
                        ) : null}
                        {!isReadOnly ? (
                          <ActionIconButton
                            icon={Trash2}
                            onClick={() => setDeleteJob(j)}
                            title="Delete delivery"
                            color="#B42318"
                            disabled={busy}
                          />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
              <span style={{ fontSize: 13, color: '#667085' }}>
                Page {page} of {totalPages} ({total} jobs)
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <ActionButton text="Previous" color="gray" onClick={() => setPage((p) => Math.max(1, p - 1))} enabled={page > 1 && !busy} />
                <ActionButton
                  text="Next"
                  color="gray"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  enabled={page < totalPages && !busy}
                />
              </div>
            </div>
          ) : (
            <p style={{ fontSize: 13, color: '#667085', marginTop: 12 }}>{total} job(s)</p>
          )}
        </>
      )}
    </div>
  );
}
