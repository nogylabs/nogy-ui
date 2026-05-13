import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCurrentUser } from '../../../shared/lib/auth';
import NotificationRecipientMatrixTable, {
  type NotificationRecipientMatrixRow,
} from '../../../shared/components/matrix/NotificationRecipientMatrixTable';
import ActionButton from '../../../shared/components/ActionButton';

const titleStyle: React.CSSProperties = { fontSize: 20, fontWeight: 600, marginBottom: 8, color: '#111827' };
const subStyle: React.CSSProperties = { fontSize: 14, color: '#667085', marginBottom: 24, lineHeight: 1.55 };
const sectionStyle: React.CSSProperties = { marginBottom: 32, padding: 20, border: '1px solid #EAECF0', borderRadius: 12, background: '#fff' };

type DefaultsV2 = { version: number; rows: NotificationRecipientMatrixRow[] };

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export default function SystemNotificationDefaults() {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string | undefined;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [serverDefaults, setServerDefaults] = useState<DefaultsV2 | null>(null);
  const [draftRows, setDraftRows] = useState<NotificationRecipientMatrixRow[]>([]);
  const [saving, setSaving] = useState(false);

  const currentUser = getCurrentUser();
  const isReadOnly = currentUser?.globalRole === 'ADMIN';

  const load = useCallback(async () => {
    if (!base) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/system/workspace-notification-defaults`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Could not load defaults');
        return;
      }
      const def = data.defaults as DefaultsV2;
      setServerDefaults(def);
      setDraftRows(JSON.parse(JSON.stringify(def.rows)) as NotificationRecipientMatrixRow[]);
    } catch (e) {
      console.error(e);
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, [base]);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = useMemo(() => {
    if (!serverDefaults) return false;
    return JSON.stringify(serverDefaults.rows) !== JSON.stringify(draftRows);
  }, [serverDefaults, draftRows]);

  const onCellChange = (eventType: string, recipientKey: string, value: boolean) => {
    setDraftRows((prev) =>
      prev.map((r) =>
        r.eventType === eventType ? { ...r, recipients: { ...r.recipients, [recipientKey]: value } } : r,
      ),
    );
  };

  const save = async () => {
    if (!base || isReadOnly || !serverDefaults) return;
    setSaving(true);
    setError('');
    try {
      const body: DefaultsV2 = { version: serverDefaults.version, rows: draftRows };
      const res = await fetch(`${base}/api/system/workspace-notification-defaults`, {
        method: 'PUT',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Save failed');
        return;
      }
      const def = data.defaults as DefaultsV2;
      setServerDefaults(def);
      setDraftRows(JSON.parse(JSON.stringify(def.rows)) as NotificationRecipientMatrixRow[]);
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 20 }}>
        <div style={{ color: '#667085' }}>Loading…</div>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <h1 style={titleStyle}>Notification defaults</h1>
      <p style={subStyle}>
        Default workspace notification matrix for <strong>new</strong> workspaces and any workspace that has not
        customized notifications. This is separate from <strong>Notifications &amp; email</strong> (SMTP and system mail
        toggles).
      </p>
      {isReadOnly ? (
        <div
          style={{
            marginBottom: 16,
            padding: 12,
            background: '#F9FAFB',
            border: '1px solid #EAECF0',
            borderRadius: 8,
            fontSize: 13,
            color: '#475467',
          }}
        >
          View only. Only a System Administrator can edit instance notification defaults.
        </div>
      ) : null}
      {error ? <div style={{ marginBottom: 12, color: '#B42318', fontSize: 13 }}>{error}</div> : null}

      <div style={sectionStyle}>
        <h2 style={{ fontSize: 16, fontWeight: 600, margin: '0 0 12px', color: '#111827' }}>Default notification matrix</h2>
        {!isReadOnly ? (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 8,
              marginBottom: 12,
            }}
          >
            <ActionButton
              text="Restore"
              color="gray"
              enabled={!saving && dirty}
              onClick={() => {
                if (!serverDefaults) return;
                setDraftRows(JSON.parse(JSON.stringify(serverDefaults.rows)) as NotificationRecipientMatrixRow[]);
              }}
            />
            <ActionButton text={saving ? 'Saving…' : 'Save'} color="black" enabled={!saving && dirty} onClick={() => void save()} />
          </div>
        ) : null}
        <NotificationRecipientMatrixTable
          rows={draftRows}
          readOnly={isReadOnly}
          saving={saving}
          onCellChange={onCellChange}
          aria-label="System default workspace notification matrix"
        />
      </div>
    </div>
  );
}
