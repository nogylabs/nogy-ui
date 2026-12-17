import { useState } from 'react';
import { Edit, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import SMTPConfigModal from './SMTPConfigModal';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import { showNotice, showConfirm } from '../../../shared/components/notice';

export type SmtpSettingsSnapshot = {
  smtpManaged?: boolean;
  smtpEnabled: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpUsername?: string;
  smtpSecure?: boolean;
  fromEmail?: string;
  fromName?: string;
  replyToEmail?: string;
};

type Props = {
  settings: SmtpSettingsSnapshot | null;
  isReadOnly: boolean;
  onRefresh: () => void | Promise<void>;
};

const sectionStyle: React.CSSProperties = { marginBottom: 32, padding: 20, border: '1px solid #EAECF0', borderRadius: 12, background: 'var(--ng-surface-panel, #fff)' };
const sectionTitleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 600, marginBottom: 16, color: '#344054' };
const smtpCardStyle: React.CSSProperties = { background: '#F9FAFB', padding: 16, borderRadius: 8, display: 'grid', gap: 12 };
const smtpRowStyle: React.CSSProperties = { display: 'flex', gap: 12, fontSize: 14 };
const smtpLabelStyle: React.CSSProperties = { fontWeight: 600, color: '#667085', minWidth: 120 };
const badgeStyle: React.CSSProperties = { padding: '6px 12px', borderRadius: 6, fontSize: 13, fontWeight: 500, width: 'fit-content' };
const emptyStateStyle: React.CSSProperties = { padding: 32, textAlign: 'center', color: '#667085', background: '#F9FAFB', borderRadius: 8, display: 'grid', gap: 16, justifyItems: 'center' };
const primaryBtnStyle: React.CSSProperties = { padding: '10px 20px', borderRadius: 8, background: 'var(--ng-primary, #111827)', color: 'var(--ng-primary-fg, #fff)', fontSize: 14, fontWeight: 500, border: 'none', cursor: 'pointer' };
const toggleRowStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 12 };

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function hasSavedSmtpTransport(s: SmtpSettingsSnapshot | null): boolean {
  if (!s) return false;
  return Boolean(
    s.smtpHost?.trim() &&
      s.smtpPort != null &&
      s.smtpPort > 0 &&
      s.smtpUsername?.trim() &&
      s.fromEmail?.trim(),
  );
}

export default function SmtpConfigurationCard({ settings, isReadOnly, onRefresh }: Props) {
  const [smtpModalOpen, setSmtpModalOpen] = useState(false);
  const [toggling, setToggling] = useState(false);
  if (settings?.smtpManaged) {
    return (
      <section style={sectionStyle}>
        <h3 style={sectionTitleStyle}>Outgoing email</h3>
        <div style={smtpCardStyle}>
          <div>{settings.smtpEnabled ? settings.fromName : 'Email delivery unavailable'}</div>
          {settings.fromEmail && <strong>{settings.fromEmail}</strong>}
          <div>Your host manages this sender. You can choose which events send email below.</div>
        </div>
      </section>
    );
  }
  const transportReady = hasSavedSmtpTransport(settings);
  const deliveryOn = Boolean(settings?.smtpEnabled);

  const handleDeleteSMTP = async () => {
    {
      const __ok = await showConfirm({ variant: 'danger', title: 'Please confirm', message: 'Are you sure you want to delete SMTP configuration?' });
      if (!__ok) return;
    }
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/settings/smtp`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include',
      });
      if (!response.ok) {
        showNotice({ variant: 'warning', message: 'Failed to delete SMTP configuration' });
        return;
      }
      await onRefresh();
    } catch (e) {
      console.error(e);
      showNotice({ variant: 'warning', message: 'Network error' });
    }
  };

  const handleToggleSmtpEnabled = async (next: boolean) => {
    if (isReadOnly) return;
    setToggling(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const res = await fetch(`${base}/api/system/settings/smtp/enabled`, {
        method: 'PATCH',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ smtpEnabled: next }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: typeof j?.message === 'string' ? j.message : 'Failed to update email delivery' });
        return;
      }
      await onRefresh();
    } catch (e) {
      console.error(e);
      showNotice({ variant: 'warning', message: 'Network error' });
    } finally {
      setToggling(false);
    }
  };

  return (
    <div style={sectionStyle}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <h3 style={sectionTitleStyle}>SMTP configuration</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          {!isReadOnly && (
            <ActionIconButton icon={Edit} onClick={() => setSmtpModalOpen(true)} title="Edit SMTP" />
          )}
          {transportReady && !isReadOnly && (
            <ActionIconButton icon={Trash2} onClick={handleDeleteSMTP} title="Delete SMTP" color="#F04438" />
          )}
        </div>
      </div>

      <div style={toggleRowStyle}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>Email delivery (SMTP)</div>
          <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
            Master switch for outbound mail (same control pattern as Activity Fields). Save host, port, username, and
            from email before enabling delivery.
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {!transportReady ? (
            <ActionIconButton
              icon={ToggleLeft}
              onClick={() => undefined}
              title="Configure SMTP (host, port, username, from email) before enabling delivery"
              disabled
            />
          ) : deliveryOn ? (
            <ActionIconButton
              icon={ToggleRight}
              onClick={() => void handleToggleSmtpEnabled(false)}
              title="Deactivate email delivery"
              color="#10B981"
              disabled={isReadOnly || toggling}
            />
          ) : (
            <ActionIconButton
              icon={ToggleLeft}
              onClick={() => void handleToggleSmtpEnabled(true)}
              title="Activate email delivery"
              disabled={isReadOnly || toggling}
            />
          )}
        </div>
      </div>

      {transportReady && settings ? (
        <div style={smtpCardStyle}>
          <div style={smtpRowStyle}>
            <span style={smtpLabelStyle}>Host:</span>
            <span>{settings.smtpHost || 'Not configured'}</span>
          </div>
          <div style={smtpRowStyle}>
            <span style={smtpLabelStyle}>Port:</span>
            <span>{settings.smtpPort ?? 'Not configured'}</span>
          </div>
          <div style={smtpRowStyle}>
            <span style={smtpLabelStyle}>Username:</span>
            <span>{settings.smtpUsername ? `${settings.smtpUsername.slice(0, 3)}***` : 'Not configured'}</span>
          </div>
          <div style={smtpRowStyle}>
            <span style={smtpLabelStyle}>From email:</span>
            <span>{settings.fromEmail || 'Not configured'}</span>
          </div>
          <div style={smtpRowStyle}>
            <span style={smtpLabelStyle}>From name:</span>
            <span>{settings.fromName || 'Not configured'}</span>
          </div>
          {deliveryOn ? (
            <div style={{ ...badgeStyle, background: '#ECFDF5', color: '#027A48' }}>✓ Email delivery on</div>
          ) : (
            <div style={{ ...badgeStyle, background: '#F2F4F7', color: '#344054' }}>Delivery off (transport saved)</div>
          )}
        </div>
      ) : (
        <div style={emptyStateStyle}>
          <p>No saved SMTP transport yet. Add host, port, username, and from email to enable the delivery toggle.</p>
          {!isReadOnly ? (
            <button type="button" onClick={() => setSmtpModalOpen(true)} style={primaryBtnStyle}>
              Configure SMTP
            </button>
          ) : null}
        </div>
      )}

      <SMTPConfigModal
        isOpen={smtpModalOpen}
        onClose={() => setSmtpModalOpen(false)}
        onSaved={() => {
          void onRefresh();
          setSmtpModalOpen(false);
        }}
        currentConfig={
          transportReady && settings
            ? {
                smtpHost: settings.smtpHost,
                smtpPort: settings.smtpPort,
                smtpUsername: settings.smtpUsername,
                smtpSecure: settings.smtpSecure,
                fromEmail: settings.fromEmail,
                fromName: settings.fromName,
                replyToEmail: settings.replyToEmail,
              }
            : undefined
        }
      />
    </div>
  );
}
