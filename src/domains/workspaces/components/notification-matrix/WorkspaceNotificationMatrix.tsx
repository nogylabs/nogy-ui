import { useCallback, useEffect, useMemo, useState } from 'react';
import NotificationRecipientMatrixTable, {
  type NotificationRecipientMatrixRow,
} from '../../../../shared/components/matrix/NotificationRecipientMatrixTable';
import ActionButton from '../../../../shared/components/ActionButton';
import { showConfirm } from '../../../../shared/components/notice';

type Mode = 'DEFAULTS' | 'CUSTOM';

type ApiResponse = {
  success?: boolean;
  mode: Mode;
  schemeId?: string | null;
  rows: NotificationRecipientMatrixRow[];
};

const bannerInfo: React.CSSProperties = {
  marginBottom: 16,
  padding: 12,
  background: '#F0F9FF',
  border: '1px solid #B9E6FE',
  borderRadius: 8,
  fontSize: 13,
  color: '#026AA2',
  lineHeight: 1.5,
};
const bannerCustom: React.CSSProperties = {
  ...bannerInfo,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  color: '#475467',
};

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

type Props = {
  workspaceId: string;
  readOnly: boolean;
};

export default function WorkspaceNotificationMatrix({ workspaceId, readOnly }: Props) {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string | undefined;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<Mode>('DEFAULTS');
  const [serverRows, setServerRows] = useState<NotificationRecipientMatrixRow[]>([]);
  const [draftRows, setDraftRows] = useState<NotificationRecipientMatrixRow[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!base) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/notification-scheme`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = (await res.json()) as ApiResponse & { message?: string };
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Could not load notification settings');
        return;
      }
      setMode(data.mode);
      setServerRows(data.rows);
      setDraftRows(JSON.parse(JSON.stringify(data.rows)) as NotificationRecipientMatrixRow[]);
    } catch (e) {
      console.error(e);
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, [base, workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = useMemo(() => JSON.stringify(serverRows) !== JSON.stringify(draftRows), [serverRows, draftRows]);

  const matrixReadOnly = readOnly || mode === 'DEFAULTS';

  const onCellChange = (eventType: string, recipientKey: string, value: boolean) => {
    setDraftRows((prev) =>
      prev.map((r) =>
        r.eventType === eventType
          ? { ...r, recipients: { ...r.recipients, [recipientKey]: value } }
          : r,
      ),
    );
  };

  const customize = async () => {
    if (!base || readOnly) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/notification-scheme/customize`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Customize failed');
        return;
      }
      const d = data as ApiResponse;
      setMode(d.mode);
      setServerRows(d.rows);
      setDraftRows(JSON.parse(JSON.stringify(d.rows)) as NotificationRecipientMatrixRow[]);
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (!base || readOnly) return;
    {
      const __ok = await showConfirm({ variant: 'danger', title: 'Please confirm', message: 'Reset this workspace to system default notification settings?' });
      if (!__ok) return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/notification-scheme/reset-to-defaults`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Reset failed');
        return;
      }
      const d = data as ApiResponse;
      setMode(d.mode);
      setServerRows(d.rows);
      setDraftRows(JSON.parse(JSON.stringify(d.rows)) as NotificationRecipientMatrixRow[]);
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!base || readOnly || mode !== 'CUSTOM') return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/notification-scheme`, {
        method: 'PUT',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ rows: draftRows }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Save failed');
        return;
      }
      const d = data as ApiResponse;
      setMode(d.mode);
      setServerRows(d.rows);
      setDraftRows(JSON.parse(JSON.stringify(d.rows)) as NotificationRecipientMatrixRow[]);
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 20, color: '#667085' }}>Loading notification settings…</div>;
  }

  return (
    <div>
      {error ? (
        <div style={{ marginBottom: 12, color: '#B42318', fontSize: 13 }}>{error}</div>
      ) : null}

      {mode === 'DEFAULTS' ? (
        <div style={bannerInfo}>
          This workspace is using the <strong>system default</strong> notification settings. Customize to edit a copy
          stored for this workspace only.
        </div>
      ) : (
        <div style={bannerCustom}>
          This workspace uses <strong>custom</strong> notification settings. Reset to fall back to system defaults.
        </div>
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: 8,
          marginBottom: 16,
        }}
      >
        {mode === 'DEFAULTS' && !readOnly ? (
          <ActionButton text={saving ? 'Working…' : 'Customize notifications'} color="black" enabled={!saving} onClick={() => void customize()} />
        ) : null}
        {mode === 'CUSTOM' && !readOnly ? (
          <>
            <ActionButton
              text="Restore"
              color="gray"
              enabled={!saving && dirty}
              onClick={() => setDraftRows(JSON.parse(JSON.stringify(serverRows)) as NotificationRecipientMatrixRow[])}
            />
            <ActionButton text={saving ? 'Saving…' : 'Save'} color="black" enabled={!saving && dirty} onClick={() => void save()} />
            <ActionButton text={saving ? 'Working…' : 'Reset to defaults'} color="gray" enabled={!saving} onClick={() => void reset()} />
          </>
        ) : null}
      </div>

      <NotificationRecipientMatrixTable
        rows={draftRows}
        readOnly={matrixReadOnly}
        saving={saving}
        onCellChange={onCellChange}
        aria-label="Workspace notification recipient matrix"
      />
    </div>
  );
}
