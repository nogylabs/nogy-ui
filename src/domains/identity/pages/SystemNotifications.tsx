import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCurrentUser } from '../../../shared/lib/auth';
import SmtpConfigurationCard, { type SmtpSettingsSnapshot } from '../components/SmtpConfigurationCard';
import NotificationJobsSection from '../components/NotificationJobsSection';
import ToggleMatrixTable, { type ToggleMatrixRow } from '../../../shared/components/matrix/ToggleMatrixTable';
import ActionButton from '../../../shared/components/ActionButton';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

type CatalogEntry = {
  eventKey: string;
  label: string;
  description: string;
  group: string;
  scope: string;
  defaultEmailEnabled: boolean;
};

type PolicyV1 = {
  version: number;
  groups: Record<string, { emailEnabled: boolean }>;
};

const titleStyle: React.CSSProperties = { fontSize: 20, fontWeight: 600, marginBottom: 24, color: '#111827' };
const subStyle: React.CSSProperties = { fontSize: 14, color: '#667085', marginBottom: 24 };
const warnStyle: React.CSSProperties = {
  background: '#FFFAEB',
  border: '1px solid #FEC84B',
  color: '#B54708',
  padding: 14,
  borderRadius: 8,
  marginBottom: 20,
  fontSize: 14,
};
const sectionStyle: React.CSSProperties = { marginBottom: 32, padding: 20, border: '1px solid #EAECF0', borderRadius: 12, background: 'var(--ng-surface-panel, #fff)' };
function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const GROUP_TITLES: Record<string, string> = {
  user_lifecycle: 'User lifecycle mail',
  access_governance: 'Access governance mail',
  operational: 'Operational (system)',
};

export default function SystemNotifications() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SmtpSettingsSnapshot | null>(null);
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [serverPolicy, setServerPolicy] = useState<PolicyV1 | null>(null);
  const [draftPolicy, setDraftPolicy] = useState<PolicyV1 | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const currentUser = getCurrentUser();
  const isReadOnly = currentUser?.globalRole === 'ADMIN';

  const loadAll = useCallback(async () => {
    const base = getRuntimeApiBase();
    setLoading(true);
    setError('');
    try {
      const [sRes, pRes] = await Promise.all([
        fetch(`${base}/api/system/settings`, { headers: authHeaders(), credentials: 'include' }),
        fetch(`${base}/api/system/notification-policy`, { headers: authHeaders(), credentials: 'include' }),
      ]);
      if (!sRes.ok) {
        setError('Could not load instance settings');
        return;
      }
      const sData = await sRes.json();
      setSettings({
        smtpManaged: sData.smtpManaged === true,
        smtpEnabled: Boolean(sData.smtpEnabled),
        smtpHost: sData.smtpHost,
        smtpPort: sData.smtpPort,
        smtpUsername: sData.smtpUsername,
        smtpSecure: sData.smtpSecure,
        fromEmail: sData.fromEmail,
        fromName: sData.fromName,
        replyToEmail: sData.replyToEmail,
      });
      if (pRes.ok) {
        const pData = await pRes.json();
        const pol = pData.policy as PolicyV1;
        const cat = Array.isArray(pData.catalog) ? (pData.catalog as CatalogEntry[]) : [];
        setCatalog(cat);
        setServerPolicy(pol);
        setDraftPolicy(JSON.parse(JSON.stringify(pol)) as PolicyV1);
      } else {
        setError('Could not load notification policy');
      }
    } catch (e) {
      console.error(e);
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const smtpIncomplete = Boolean(
    settings?.smtpEnabled &&
      (!settings.smtpHost || !settings.smtpPort || !settings.smtpUsername || !settings.fromEmail)
  );
  const showWarning = !settings?.smtpManaged && (!settings?.smtpEnabled || smtpIncomplete);

  const dirty = useMemo(() => {
    if (!serverPolicy || !draftPolicy) return false;
    return JSON.stringify(serverPolicy) !== JSON.stringify(draftPolicy);
  }, [serverPolicy, draftPolicy]);

  const rowsByGroup = useMemo(() => {
    if (!draftPolicy || !catalog.length) return new Map<string, ToggleMatrixRow[]>();
    const map = new Map<string, ToggleMatrixRow[]>();
    for (const c of catalog) {
      const g = c.group || 'operational';
      const row: ToggleMatrixRow = {
        eventKey: c.eventKey,
        label: c.label,
        description: c.description,
        emailEnabled: draftPolicy.groups[c.eventKey]?.emailEnabled ?? c.defaultEmailEnabled,
      };
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(row);
    }
    return map;
  }, [catalog, draftPolicy]);

  const setToggle = (eventKey: string, value: boolean) => {
    setDraftPolicy((prev) => {
      if (!prev) return prev;
      const next = { ...prev, groups: { ...prev.groups } };
      if (next.groups[eventKey]) {
        next.groups[eventKey] = { ...next.groups[eventKey], emailEnabled: value };
      }
      return next;
    });
  };

  const savePolicy = async () => {
    if (!draftPolicy || isReadOnly) return;
    const base = getRuntimeApiBase();
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/system/notification-policy`, {
        method: 'PUT',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify(draftPolicy),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Save failed');
        return;
      }
      const pol = data.policy as PolicyV1;
      setServerPolicy(pol);
      setDraftPolicy(JSON.parse(JSON.stringify(pol)) as PolicyV1);
    } catch (e) {
      console.error(e);
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 20 }}>
        <p style={{ color: '#667085' }}>Loading…</p>
      </div>
    );
  }

  return (
    <div>
      <h2 style={titleStyle}>Notifications &amp; email</h2>
      <p style={subStyle}>
        Configure SMTP and instance-level email toggles. Workspace collaboration matrices live under each workspace’s
        settings. For the <strong>default</strong> matrix applied to new workspaces, use{' '}
        <Link to="/settings/notifications/default" style={{ color: '#026AA2', fontWeight: 600 }}>
          Notification defaults
        </Link>
        .
      </p>

      {showWarning ? (
        <div style={warnStyle} role="status">
          <strong>Notifications are not fully operational.</strong>{' '}
          {settings?.smtpEnabled
            ? 'SMTP is enabled but configuration looks incomplete (host, port, username, or from email).'
            : 'Email delivery is disabled or SMTP is not configured.'}{' '}
          Fix SMTP below to send mail.
        </div>
      ) : null}

      {isReadOnly ? (
        <p style={{ fontSize: 13, color: '#667085', marginBottom: 16 }}>
          View only. Only a <strong>System administrator</strong> can edit these settings.
        </p>
      ) : null}

      {error ? (
        <p style={{ color: '#B42318', marginBottom: 12 }} role="alert">
          {error}
        </p>
      ) : null}

      <SmtpConfigurationCard settings={settings} isReadOnly={isReadOnly} onRefresh={loadAll} />

      <div style={sectionStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 12 }}>
          <h3 style={{ fontSize: 16, fontWeight: 600, color: '#344054', margin: 0 }}>Outbound email by event</h3>
          {!isReadOnly ? (
            <ActionButton text={saving ? 'Saving…' : 'Save policy'} color="black" onClick={() => void savePolicy()} enabled={!saving && dirty} />
          ) : null}
        </div>
        <p style={{ fontSize: 13, color: '#667085', marginBottom: 16 }}>
          Toggles apply to system-scoped mail only. Keys align with the engine catalog in <code>nogy-core</code>.
        </p>
        {Array.from(rowsByGroup.entries()).map(([group, rows]) => (
          <ToggleMatrixTable
            key={group}
            title={GROUP_TITLES[group] || group}
            rows={rows}
            readOnly={isReadOnly}
            disabled={!settings?.smtpEnabled}
            onToggle={setToggle}
          />
        ))}
      </div>

      <NotificationJobsSection isReadOnly={isReadOnly} />
    </div>
  );
}
