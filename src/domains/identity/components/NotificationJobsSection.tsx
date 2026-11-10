import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle,
  Filter,
  Hourglass,
  LoaderCircle,
  Mail,
  Trash2,
  XCircle,
} from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmActionModal from '../../../shared/components/ConfirmActionModal';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import { SETTINGS_PAGE_SIZE_OPTIONS } from '../../../shared/components/settings/useClientTablePage';
import { useSettingsListSelection } from '../../../shared/components/settings/useSettingsListSelection';
import SettingsListCheckbox from '../../../shared/components/settings/SettingsListCheckbox';
import { showNotice } from '../../../shared/components/notice';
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

type StatusTab = 'ALL' | 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED';

type StatusCounts = Record<StatusTab, number>;

const EMPTY_COUNTS: StatusCounts = {
  ALL: 0,
  PENDING: 0,
  PROCESSING: 0,
  DONE: 0,
  FAILED: 0,
};

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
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
  const [statusCounts, setStatusCounts] = useState<StatusCounts>(EMPTY_COUNTS);
  const [statusTab, setStatusTab] = useState<StatusTab>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(SETTINGS_PAGE_SIZE_OPTIONS[1]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [clearModal, setClearModal] = useState<null | { scope: 'sent' | 'unsent' | 'selected' }>(null);
  const [deleteJob, setDeleteJob] = useState<NotificationJobRow | null>(null);

  const selection = useSettingsListSelection(jobs);

  const fetchJobs = useCallback(async (pageNum: number, size: number, tab: StatusTab) => {
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string | undefined;
    if (!base) return;
    setLoading(true);
    setError('');
    try {
      const statusQuery = tab === 'ALL' ? '' : `&status=${tab}`;
      const res = await fetch(
        `${base}/api/system/notifications/jobs?page=${pageNum}&pageSize=${size}${statusQuery}`,
        { headers: authHeaders(), credentials: 'include' },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.error === 'string' ? data.error : 'Could not load delivery jobs');
        setJobs([]);
        setTotal(0);
        setPendingEventCount(0);
        setStatusCounts(EMPTY_COUNTS);
        return;
      }
      setJobs(Array.isArray(data.jobs) ? data.jobs : []);
      setTotal(typeof data.total === 'number' ? data.total : 0);
      setPendingEventCount(typeof data.pendingEventCount === 'number' ? data.pendingEventCount : 0);
      const counts = data.statusCounts;
      setStatusCounts({
        ALL: typeof counts?.ALL === 'number' ? counts.ALL : 0,
        PENDING: typeof counts?.PENDING === 'number' ? counts.PENDING : 0,
        PROCESSING: typeof counts?.PROCESSING === 'number' ? counts.PROCESSING : 0,
        DONE: typeof counts?.DONE === 'number' ? counts.DONE : 0,
        FAILED: typeof counts?.FAILED === 'number' ? counts.FAILED : 0,
      });
    } catch (e) {
      console.error(e);
      setError('Network error');
      setJobs([]);
      setTotal(0);
      setPendingEventCount(0);
      setStatusCounts(EMPTY_COUNTS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchJobs(page, pageSize, statusTab);
  }, [page, pageSize, statusTab, fetchJobs]);

  useEffect(() => {
    selection.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clear when tab / page data changes
  }, [statusTab, page, pageSize, jobs.length]);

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
        showNotice({ variant: 'warning', message: typeof data?.error === 'string' ? data.error : 'Retry failed' });
        return;
      }
      await fetchJobs(page, pageSize, statusTab);
    } catch (e) {
      console.error(e);
      showNotice({ variant: 'warning', message: 'Network error' });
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
      selection.clearSelection();
      await fetchJobs(page, pageSize, statusTab);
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
      const selectedIds = [...selection.selectedIds];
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
      selection.clearSelection();
      const nextPage = scope === 'selected' ? page : 1;
      if (nextPage !== page) setPage(nextPage);
      await fetchJobs(nextPage, pageSize, statusTab);
    } catch (e) {
      console.error(e);
      setError('Network error while deleting jobs');
    } finally {
      setBusy(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const pageIndex = page - 1;
  const rangeStart = total === 0 ? 0 : pageIndex * pageSize + 1;
  const rangeEnd = Math.min(pageIndex * pageSize + pageSize, total);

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
          message: `This removes ${selection.selectionCount} selected job${selection.selectionCount === 1 ? '' : 's'}.`,
          confirm: 'Delete selected',
        };

  return (
    <div style={{ marginBottom: 32, padding: 20, border: '1px solid #EAECF0', borderRadius: 12, background: 'var(--ng-surface-panel, #fff)' }}>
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

      <h3 style={{ fontSize: 16, fontWeight: 600, color: '#344054', margin: '0 0 8px' }}>Outbound delivery jobs</h3>
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 16, lineHeight: 1.5 }}>
        Filter by status and page through delivery attempts.{' '}
        <strong>PENDING</strong> is waiting to send, <strong>PROCESSING</strong> is in progress,{' '}
        <strong>DONE</strong> was sent, and <strong>FAILED</strong> is an error.
        {pendingEventCount > 0
          ? ` ${pendingEventCount} event${pendingEventCount === 1 ? ' is' : 's are'} still waiting and ${pendingEventCount === 1 ? 'is' : 'are'} not in this table. Clear unsent removes them.`
          : ' No events are waiting outside this table.'}
      </p>

      <div style={{ marginBottom: 16 }}>
        <SettingsListControls
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          total={total}
          pageIndex={pageIndex}
          totalPages={totalPages}
          pageSize={pageSize}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
            selection.clearSelection();
          }}
          canPrev={page > 1 && !busy}
          canNext={page < totalPages && total > 0 && !busy}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
          selectionCount={isReadOnly ? 0 : selection.selectionCount}
          actionsOpen={selection.actionsOpen}
          onActionsOpenChange={selection.setActionsOpen}
          menuActions={
            isReadOnly
              ? undefined
              : [
                  {
                    key: 'delete-selected',
                    label: 'Delete',
                    icon: 'delete',
                    tone: 'danger',
                    disabled: busy || selection.selectionCount === 0,
                    onClick: () => setClearModal({ scope: 'selected' }),
                  },
                  {
                    key: 'clear-sent',
                    label: 'Clear sent and failed',
                    icon: 'delete',
                    tone: 'danger',
                    requireSelection: false,
                    disabled: busy,
                    onClick: () => setClearModal({ scope: 'sent' }),
                  },
                  {
                    key: 'clear-unsent',
                    label: 'Clear unsent',
                    icon: 'delete',
                    tone: 'danger',
                    requireSelection: false,
                    disabled: busy,
                    onClick: () => setClearModal({ scope: 'unsent' }),
                  },
                ]
          }
          leading={
            <SegmentedTabs<StatusTab>
              aria-label="Delivery job status"
              value={statusTab}
              onChange={(next) => {
                setStatusTab(next);
                setPage(1);
                selection.clearSelection();
              }}
              items={[
                { value: 'ALL', label: 'All', icon: Filter, count: statusCounts.ALL },
                { value: 'PENDING', label: 'Pending', icon: Hourglass, count: statusCounts.PENDING },
                { value: 'PROCESSING', label: 'Processing', icon: LoaderCircle, count: statusCounts.PROCESSING },
                { value: 'DONE', label: 'Done', icon: CheckCircle, count: statusCounts.DONE },
                { value: 'FAILED', label: 'Failed', icon: XCircle, count: statusCounts.FAILED },
              ]}
            />
          }
        />
      </div>

      {error ? (
        <p style={{ color: '#B42318', marginBottom: 8 }} role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p style={{ color: '#667085' }}>Loading jobs…</p>
      ) : jobs.length === 0 ? (
        <p style={{ padding: 24, textAlign: 'center', color: '#667085' }}>
          {statusTab === 'ALL'
            ? 'No delivery jobs yet. Try a board share or the pipeline test.'
            : 'No delivery jobs in this view. Try another tab.'}
        </p>
      ) : (
        <div style={settingsTableContainerStyle}>
          <table style={settingsTableStyle}>
            <thead>
              <tr style={settingsHeaderRowStyle}>
                <th style={{ ...settingsHeaderCellStyle, width: 44 }}>
                  {!isReadOnly ? (
                    <SettingsListCheckbox
                      checked={selection.allSelectableSelected}
                      indeterminate={selection.someSelectableSelected && !selection.allSelectableSelected}
                      disabled={busy || jobs.length === 0}
                      onChange={(v) => selection.toggleSelectAll(v)}
                      aria-label="Select all jobs on this page"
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
              {jobs.map((j) => {
                const isSelected = selection.selectedIds.has(j.id);
                return (
                  <tr
                    key={j.id}
                    style={{
                      ...settingsRowStyle,
                      background: isSelected ? '#EFF6FF' : undefined,
                    }}
                  >
                    <td style={settingsCellStyle}>
                      {!isReadOnly ? (
                        <SettingsListCheckbox
                          checked={isSelected}
                          disabled={busy}
                          aria-label={`Select job ${j.domainEventType || j.id}`}
                          onChange={() => selection.toggleSelect(j.id)}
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
