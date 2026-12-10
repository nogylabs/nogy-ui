import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import { useClientTablePage } from '../../../shared/components/settings/useClientTablePage';
import {
  settingsBadgeStyle,
  settingsCellStyle,
  settingsHeaderCellStyle,
  settingsHeaderRowStyle,
  settingsRowStyle,
  settingsTableContainerStyle,
  settingsTableStyle,
} from '../../../shared/components/settings/settingsTableStyles';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

type ModeRow = { mode: string; status: 'online' | 'degraded' | 'offline' | 'unknown' };
type InstanceRow = {
  instanceId: string;
  modes: string[];
  version: string;
  lastHeartbeatAt: string;
  lastQueueError: string | null;
};
type FailureRow = { id: string; lastError: string | null; completedAt: string | null };
type HealthBody = {
  success: boolean;
  modes: ModeRow[];
  queue: {
    pending: number;
    retrying: number;
    processing: number;
    expiredLeases: number;
    failed: number;
    oldestPendingAgeMs: number | null;
    waitingForWorker: boolean;
  };
  instances: InstanceRow[];
  recentFailures: FailureRow[];
};

const titleStyle: CSSProperties = { fontSize: 20, fontWeight: 600, marginBottom: 8, color: '#111827' };
const subStyle: CSSProperties = { fontSize: 14, color: '#667085', marginTop: 0, marginBottom: 16 };
const sectionTitleStyle: CSSProperties = { fontSize: 16, fontWeight: 600, color: '#344054', margin: '28px 0 8px' };

const MODE_DETAIL: Record<string, string> = {
  email: 'Sends EMAIL_DELIVERY jobs',
  notification: 'Turns domain events into those jobs',
};

function ageLabel(ms: number | null): string {
  if (ms == null) return 'none';
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.round(seconds / 60)}m`;
}

function statusBadge(status: ModeRow['status']): CSSProperties {
  if (status === 'online') return { ...settingsBadgeStyle, background: '#ECFDF5', color: '#027A48' };
  if (status === 'degraded') return { ...settingsBadgeStyle, background: '#FFFAEB', color: '#B54708' };
  if (status === 'offline') return { ...settingsBadgeStyle, background: '#FEF3F2', color: '#B42318' };
  return { ...settingsBadgeStyle, background: '#F2F4F7', color: '#344054' };
}

function PaginatedSettingsTable<T>({
  items,
  headers,
  columns,
  emptyText,
  renderRow,
  rowKey,
}: {
  items: T[];
  headers: string[];
  columns: number;
  emptyText: string;
  rowKey: (item: T) => string;
  renderRow: (item: T) => ReactNode;
}) {
  const pager = useClientTablePage(items);

  return (
    <div>
      {items.length > 0 ? (
        <div style={{ marginBottom: 12 }}>
          <SettingsListControls
            {...pager}
            onPageSizeChange={pager.setPageSize}
            onPrev={pager.goPrev}
            onNext={pager.goNext}
          />
        </div>
      ) : null}
      <div style={settingsTableContainerStyle}>
        <table style={settingsTableStyle}>
          <thead>
            <tr style={settingsHeaderRowStyle}>
              {headers.map((header) => (
                <th key={header} style={settingsHeaderCellStyle}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.length === 0
              ? emptyRow(columns, emptyText)
              : pager.pageItems.map((item) => (
                <tr key={rowKey(item)} style={settingsRowStyle}>
                  {renderRow(item)}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function emptyRow(columns: number, text: string) {
  return (
    <tr style={settingsRowStyle}>
      <td style={settingsCellStyle} colSpan={columns}>{text}</td>
    </tr>
  );
}

export default function SystemWorkerHealth() {
  const [body, setBody] = useState<HealthBody | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    // Empty REACT_APP_API_BASE_URL = same-origin (single-host); non-empty keeps local/multi-host.
    const base = getRuntimeApiBase();
    const token = localStorage.getItem('token');
    if (!token) {
      setError('Sign in as a system administrator to view worker health.');
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${base}/api/system/worker-health`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 || res.status === 401) {
        setBody(null);
        setError(typeof data?.error === 'string' ? data.error : 'System Administrator access required');
        return;
      }
      if (!res.ok) {
        setError('Worker health is unavailable.');
        return;
      }
      setBody(data as HealthBody);
      setError('');
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 15_000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (loading) return <div style={{ color: '#667085' }}>Loading worker health…</div>;

  return (
    <div>
      <h2 style={titleStyle}>Worker health</h2>
      <p style={subStyle}>
        One worker process reports two modes. Email sends mail. Notification creates the jobs that email sends.
        A stopped worker stays offline here and does not change public health.
      </p>
      {error ? <p style={{ color: '#B42318' }} role="alert">{error}</p> : null}
      {body ? (
        <>
          <p style={subStyle}>
            Pending {body.queue.pending} · retrying {body.queue.retrying} · processing {body.queue.processing} · expired
            leases {body.queue.expiredLeases} · failed {body.queue.failed} · oldest pending {ageLabel(body.queue.oldestPendingAgeMs)}
          </p>
          {body.queue.waitingForWorker ? (
            <p style={{ color: '#B54708', fontSize: 14 }}>Email jobs are waiting and no email worker is online.</p>
          ) : null}

          <h3 style={sectionTitleStyle}>Modes</h3>
          <PaginatedSettingsTable
            items={body.modes}
            headers={['Mode', 'What it does', 'Status']}
            columns={3}
            emptyText="No modes reported."
            rowKey={(mode) => mode.mode}
            renderRow={(mode) => (
              <>
                <td style={settingsCellStyle}>{mode.mode}</td>
                <td style={settingsCellStyle}>{MODE_DETAIL[mode.mode] || 'Reserved. This mode does not run yet.'}</td>
                <td style={settingsCellStyle}>
                  <span style={statusBadge(mode.status)}>{mode.status}</span>
                </td>
              </>
            )}
          />

          <h3 style={sectionTitleStyle}>Instances</h3>
          <PaginatedSettingsTable
            items={body.instances}
            headers={['Modes', 'Version', 'Last heartbeat', 'Last error']}
            columns={4}
            emptyText="No heartbeat in the last day."
            rowKey={(instance) => instance.instanceId}
            renderRow={(instance) => (
              <>
                <td style={settingsCellStyle}>{instance.modes.join(', ') || 'no mode'}</td>
                <td style={settingsCellStyle}>{instance.version || '—'}</td>
                <td style={settingsCellStyle}>{new Date(instance.lastHeartbeatAt).toLocaleString()}</td>
                <td style={settingsCellStyle}>{instance.lastQueueError || '—'}</td>
              </>
            )}
          />

          <h3 style={sectionTitleStyle}>Recent failures</h3>
          <PaginatedSettingsTable
            items={body.recentFailures}
            headers={['Error', 'When']}
            columns={2}
            emptyText="No failed jobs."
            rowKey={(row) => row.id}
            renderRow={(row) => (
              <>
                <td style={settingsCellStyle}>{row.lastError || 'Failed'}</td>
                <td style={settingsCellStyle}>{row.completedAt ? new Date(row.completedAt).toLocaleString() : '—'}</td>
              </>
            )}
          />
        </>
      ) : null}
    </div>
  );
}
