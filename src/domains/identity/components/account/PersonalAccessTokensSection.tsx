import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import ActionButton from '../../../../shared/components/ActionButton';
import ConfirmActionModal from '../../../../shared/components/ConfirmActionModal';
import ModalShell from './ModalShell';
import PersonalAccessTokenRevealModal from './PersonalAccessTokenRevealModal';
import { showToast } from '../../../../shared/components/toast';
import { getRuntimeApiBase } from '../../../../shared/lib/runtime-api-base';

type PatRow = {
  id: string;
  name: string;
  tokenPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  status: 'active' | 'revoked' | 'expired';
};

function apiBase(): string {
  return getRuntimeApiBase();
}

function sessionHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Never';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return '—';
  }
}

function statusLabel(status: PatRow['status']): string {
  switch (status) {
    case 'active':
      return 'Active';
    case 'revoked':
      return 'Revoked';
    case 'expired':
      return 'Expired';
    default:
      return status;
  }
}

export default function PersonalAccessTokensSection() {
  const [tokens, setTokens] = useState<PatRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [revealToken, setRevealToken] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<PatRow | null>(null);
  const [name, setName] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [busy, setBusy] = useState(false);

  const loadTokens = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase()}/api/auth/me/tokens`, {
        headers: sessionHeaders(),
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to load tokens');
      const data = await res.json();
      setTokens(Array.isArray(data.tokens) ? data.tokens : []);
    } catch (e) {
      console.error(e);
      setTokens([]);
      showToast({ variant: 'red', message: 'Could not load personal access tokens' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTokens();
  }, [loadTokens]);

  const handleCreate = async () => {
    setBusy(true);
    try {
      const body: { name: string; expiresAt?: string } = { name: name.trim() };
      if (expiresAt) body.expiresAt = new Date(expiresAt).toISOString();
      const res = await fetch(`${apiBase()}/api/auth/me/tokens`, {
        method: 'POST',
        headers: sessionHeaders(),
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Create failed');
      }
      setCreateOpen(false);
      setName('');
      setExpiresAt('');
      setRevealToken(data.token);
      await loadTokens();
      showToast({ variant: 'green', message: 'Personal access token created' });
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Create failed' });
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`${apiBase()}/api/auth/me/tokens/${revokeTarget.id}`, {
        method: 'DELETE',
        headers: sessionHeaders(),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Revoke failed');
      setRevokeTarget(null);
      await loadTokens();
      showToast({ variant: 'green', message: 'Token revoked' });
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Revoke failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={titleStyle}>Personal access tokens</div>
          <div style={subtitleStyle}>
            Use tokens for MCP, CLI, and API integrations. Same permissions as your account.
          </div>
        </div>
        <ActionButton text="Create token" color="black" onClick={() => setCreateOpen(true)} />
      </div>

      {loading ? (
        <p style={{ color: '#667085', fontSize: 14, marginTop: 16 }}>Loading…</p>
      ) : tokens.length === 0 ? (
        <p style={{ color: '#667085', fontSize: 14, marginTop: 16 }}>No tokens yet.</p>
      ) : (
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>Name</th>
                <th style={thStyle}>Prefix</th>
                <th style={thStyle}>Created</th>
                <th style={thStyle}>Last used</th>
                <th style={thStyle}>Expires</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tokens.map((row) => (
                <tr key={row.id}>
                  <td style={tdStyle}>{row.name}</td>
                  <td style={tdStyle}>
                    <code style={codeStyle}>{row.tokenPrefix}…</code>
                  </td>
                  <td style={tdStyle}>{formatDate(row.createdAt)}</td>
                  <td style={tdStyle}>{formatDate(row.lastUsedAt)}</td>
                  <td style={tdStyle}>{row.expiresAt ? formatDate(row.expiresAt) : 'Never'}</td>
                  <td style={tdStyle}>{statusLabel(row.status)}</td>
                  <td style={tdStyle}>
                    {row.status === 'active' ? (
                      <button type="button" style={linkBtnStyle} onClick={() => setRevokeTarget(row)}>
                        Revoke
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {createOpen && (
        <ModalShell
          title="Create personal access token"
          onClose={() => !busy && setCreateOpen(false)}
          footer={
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <ActionButton text="Cancel" onClick={() => setCreateOpen(false)} enabled={!busy} />
              <ActionButton
                text="Create"
                color="black"
                onClick={() => void handleCreate()}
                enabled={!busy && !!name.trim()}
              />
            </div>
          }
        >
          <label style={labelStyle} htmlFor="pat-name">
            Name
          </label>
          <input
            id="pat-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Cursor IDE"
            style={inputStyle}
            maxLength={120}
          />
          <label style={{ ...labelStyle, marginTop: 12 }} htmlFor="pat-expires">
            Expires at (optional)
          </label>
          <input
            id="pat-expires"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            style={inputStyle}
          />
        </ModalShell>
      )}

      {revealToken ? (
        <PersonalAccessTokenRevealModal token={revealToken} onClose={() => setRevealToken(null)} />
      ) : null}

      <ConfirmActionModal
        open={!!revokeTarget}
        title="Revoke token?"
        message={
          revokeTarget
            ? `Revoke "${revokeTarget.name}" (${revokeTarget.tokenPrefix}…)? This cannot be undone.`
            : ''
        }
        confirmLabel="Revoke"
        onConfirm={() => void handleRevoke()}
        onCancel={() => setRevokeTarget(null)}
        loading={busy}
      />
    </div>
  );
}

const cardStyle: CSSProperties = {
  border: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 10,
  boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
  padding: 16,
};

const titleStyle: CSSProperties = { fontSize: 14, fontWeight: 700, color: '#111827' };
const subtitleStyle: CSSProperties = { fontSize: 12, color: '#667085', marginTop: 4 };
const tableStyle: CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 13 };
const thStyle: CSSProperties = {
  textAlign: 'left',
  padding: '10px 8px',
  borderBottom: '1px solid #EAECF0',
  color: '#667085',
  fontWeight: 600,
};
const tdStyle: CSSProperties = { padding: '10px 8px', borderBottom: '1px solid #F2F4F7', color: '#344054' };
const codeStyle: CSSProperties = { fontFamily: 'monospace', fontSize: 12 };
const linkBtnStyle: CSSProperties = {
  border: 'none',
  background: 'none',
  color: '#B42318',
  cursor: 'pointer',
  fontWeight: 600,
  padding: 0,
};
const labelStyle: CSSProperties = { display: 'block', fontSize: 13, fontWeight: 600, color: '#344054', marginBottom: 6 };
const inputStyle: CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  boxSizing: 'border-box',
};
