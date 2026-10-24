import { useCallback, useEffect, useState } from 'react';
import { Mail, Trash2 } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmActionModal from '../../../shared/components/ConfirmActionModal';
import MatrixCheckbox from '../../../shared/components/MatrixCheckbox';
import {
  settingsBadgeStyle,
  settingsCellStyle,
  settingsHeaderCellStyle,
  settingsHeaderRowStyle,
  settingsRowStyle,
  settingsTableContainerStyle,
  settingsTableStyle,
} from '../../../shared/components/settings/settingsTableStyles';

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

const PAGE_SIZE = 50;

function pageWindow(current: number, totalPages: number): Array<number | 'gap'> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const pages: Array<number | 'gap'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) pages.push('gap');
  for (let n = start; n <= end; n += 1) pages.push(n);
  if (end < totalPages - 1) pages.push('gap');
  pages.push(totalPages);
  return pages;
}

function statusBadge(status: string): React.CSSProperties {
  if (status === 'DONE') return { ...settingsBadgeStyle, background: '#ECFDF5', color: '#027A48' };
  if (status === 'FAILED') return { ...settingsBadgeStyle, background: '#FEF3F2', color: '#B42318' };
  if (status === 'PROCESSING') return { ...settingsBadgeStyle, background: '#EFF8FF', color: '#175CD3' };
  return { ...settingsBadgeStyle, background: '#F2F4F7', color: '#344054' };
}

export default function NotificationJobsSection({ isReadOnly }: { isReadOnly: boolean }) {
  const [jobs, setJobs] = useState<NotificationJobRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pendingEventCount, setPendingEventCount] = useState(0);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [clearModal, setClearModal] = useState<null | { scope: 'sent' | 'unsent' | 'selected' }>(null);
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
        setPendingEventCount(0);
        return;
      }
      setJobs(Array.isArray(data.jobs) ? data.jobs : []);
      setTotal(typeof data.total === 'number' ? data.total : 0);
      setPendingEventCount(typeof data.pendingEventCount === 'number' ? data.pendingEventCount : 0);
    } catch (e) {
      console.error(e);
      setError('Network error');
      setJobs([]);
      setTotal(0);
      setPendingEventCount(0);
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
      setSelectedIds((current) => current.filter((id) => id !== job.id));
      await fetchJobs(page);
    } catch (e) {
      console.error(e);
      setError('Network error while deleting jobs');
    } finally {
      setBusy(false);
    }
  };

  const executeClearJobs = async (scope: 'sent' | 'unsent' | 'selected') => {
    if (isReadOnly) return;
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string | undefined;
    if (!base) return;
    setBusy(true);
    setError('');
    try {
      const res = scope === 'selected'
        ? await fetch(`${base}/api/system/notifications/jobs/bulk-delete`, {
            method: 'POST',
            headers: authHeaders(),
            credentials: 'include',
            body: JSON.stringify({ ids: selectedIds }),
          })
        : await fetch(`${base}/api/system/notifications/jobs?scope=${scope}`, {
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
      if (scope === 'selected') setSelectedIds([]);
      const nextPage = scope === 'selected' ? page : 1;
      if (nextPage !== page) setPage(nextPage);
      await fetchJobs(nextPage);
    } catch (e) {
      console.error(e);
      setError('Network error while deleting jobs');
    } finally {
      setBusy(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageIds = jobs.map((job) => job.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
  const clearCopy = clearModal?.scope === 'sent'
    ? {
        title: 'Clear sent and failed jobs?',
        message: 'This removes every sent job and every failed job, including rows on other pages. Pending and in-progress jobs stay.',
        confirm: 'Clear sent and failed',
      }
    : clearModal?.scope === 'unsent'
      ? {
          title: 'Clear unsent mail?',
          message: `This removes every pending job and ${pendingEventCount} event${pendingEventCount === 1 ? '' : 's'} still waiting to become a job. Sent, failed, and in-progress jobs stay.`,
          confirm: 'Clear unsent',
        }
      : {
          title: 'Delete selected jobs?',
          message: `This removes ${selectedIds.length} selected job${selectedIds.length === 1 ? '' : 's'}.`,
          confirm: 'Delete selected',
        };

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
        title={clearModal === null ? '' : clearCopy.title}
        message={clearModal === null ? null : <p style={{ margin: '12px 0 0' }}>{clearCopy.message}</p>}
        warningBullets={clearModal ? ['This cannot be undone.'] : []}
        confirmLabel={clearModal === null ? 'Confirm' : clearCopy.confirm}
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
              text={busy ? '…' : `Delete selected${selectedIds.length ? ` (${selectedIds.length})` : ''}`}
              color="danger"
              onClick={() => setClearModal({ scope: 'selected' })}
              enabled={!busy && selectedIds.length > 0}
            />
            <ActionButton
              text={busy ? '…' : 'Clear sent and failed'}
              color="gray"
              onClick={() => setClearModal({ scope: 'sent' })}
              enabled={!busy}
            />
            <ActionButton
              text={busy ? '…' : 'Clear unsent'}
              color="black"
              onClick={() => setClearModal({ scope: 'unsent' })}
              enabled={!busy}
            />
          </div>
        ) : null}
      </div>
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 8 }}>
        Each page lists 50 jobs. <strong>PENDING</strong> is waiting to send, <strong>PROCESSING</strong> is in progress, <strong>DONE</strong> was sent, and <strong>FAILED</strong> is an error.
        {pendingEventCount > 0
          ? ` ${pendingEventCount} event${pendingEventCount === 1 ? ' is' : 's are'} still waiting and ${pendingEventCount === 1 ? 'is' : 'are'} not in this table. Clear unsent removes them.`
          : ' No events are waiting outside this table.'}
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
          <div style={settingsTableContainerStyle}>
            <table style={settingsTableStyle}>
              <thead>
                <tr style={settingsHeaderRowStyle}>
                  <th style={{ ...settingsHeaderCellStyle, width: 44 }}>
                    {!isReadOnly ? (
                      <MatrixCheckbox
                        checked={allPageSelected}
                        disabled={busy || pageIds.length === 0}
                        aria-label="Select all jobs on this page"
                        onChange={(next) => {
                          setSelectedIds((current) => next
                            ? [...new Set([...current, ...pageIds])]
                            : current.filter((id) => !pageIds.includes(id)));
                        }}
                      />
                    ) : null}
                  </th>
                  <th style={settingsHeaderCellStyle}>Created</th>
                  <th style={settingsHeaderCellStyle}>Status</th>
                  <th style={settingsHeaderCellStyle}>Event</th>
                  <th style={settingsHeaderCellStyle}>To</th>
                  <th style={{ ...settingsHeaderCellStyle, maxWidth: 200 }}>Subject</th>
                  <th style={{ ...settingsHeaderCellStyle, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id} style={settingsRowStyle}>
                    <td style={settingsCellStyle}>
                      {!isReadOnly ? (
                        <MatrixCheckbox
                          checked={selectedIds.includes(j.id)}
                          disabled={busy}
                          aria-label={`Select job ${j.domainEventType || j.id}`}
                          onChange={(next) => {
                            setSelectedIds((current) => next ? [...current, j.id] : current.filter((id) => id !== j.id));
                          }}
                        />
                      ) : null}
                    </td>
                    <td style={settingsCellStyle}>{new Date(j.createdAt).toLocaleString()}</td>
                    <td style={settingsCellStyle}>
                      <span style={statusBadge(j.status)} title={j.smtpMessageId || j.lastError || undefined}>{j.status}</span>
                    </td>
                    <td style={settingsCellStyle}>
                      <span style={{ fontSize: 12, color: '#667085' }}>{j.domainEventType || '—'}</span>
                    </td>
                    <td style={settingsCellStyle}>{j.recipientPreview || '—'}</td>
                    <td style={{ ...settingsCellStyle, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={j.subjectPreview}>
                      {j.subjectPreview || '—'}
                    </td>
                    <td style={{ ...settingsCellStyle, textAlign: 'right' }}>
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
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: '#667085' }}>
              Page {page} of {totalPages} ({total} jobs, 50 per page)
            </span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <ActionButton text="Previous" color="gray" onClick={() => setPage((p) => Math.max(1, p - 1))} enabled={page > 1 && !busy} />
              {pageWindow(page, totalPages).map((item, index) => item === 'gap' ? (
                <span key={`gap-${index}`} style={{ fontSize: 13, color: '#667085', alignSelf: 'center' }}>…</span>
              ) : (
                <ActionButton
                  key={item}
                  text={String(item)}
                  color={item === page ? 'black' : 'gray'}
                  onClick={() => setPage(item)}
                  enabled={item !== page && !busy}
                />
              ))}
              <ActionButton text="Next" color="gray" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} enabled={page < totalPages && !busy} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
