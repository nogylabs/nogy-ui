import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import UserSelector, { type UserSelectorOption } from '../../../../shared/components/UserSelector';
import ActionButton from '../../../../shared/components/ActionButton';

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  const h: HeadersInit = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

export default function TransferOwnershipModal({
  open,
  workspaceId,
  onClose,
  onTransferred,
}: {
  open: boolean;
  workspaceId: string;
  onClose: () => void;
  onTransferred: () => void;
}) {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const [users, setUsers] = useState<UserSelectorOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !workspaceId) return;
    setLoading(true);
    setError('');
    setSelectedId(null);
    fetch(`${base}/api/workspaces/${workspaceId}/ownership/transfer-candidates`, {
      headers: authHeaders(),
      credentials: 'include',
    })
      .then(async (res) => {
        const j = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(typeof j?.message === 'string' ? j.message : 'Failed to load candidates');
        }
        const list = Array.isArray(j?.users) ? j.users : [];
        setUsers(
          list.map((u: { id: string; email: string; fullName: string | null }) => ({
            id: u.id,
            email: u.email,
            fullName: u.fullName ?? undefined,
          })),
        );
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'Failed to load');
        setUsers([]);
      })
      .finally(() => setLoading(false));
  }, [open, workspaceId, base]);

  const transfer = async () => {
    if (!selectedId) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/ownership/transfer`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ newOwnerUserId: selectedId }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof j?.message === 'string' ? j.message : 'Transfer failed');
        return;
      }
      onTransferred();
      onClose();
    } catch {
      setError('Network error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#111827' }}>Transfer ownership</h3>
          <button type="button" onClick={onClose} style={iconBtn} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <p style={{ fontSize: 13, color: '#667085', margin: '0 0 12px' }}>
          Select a workspace manager or an instance administrator. The previous owner becomes a manager when needed.
        </p>
        {loading ? (
          <p style={{ fontSize: 14, color: '#667085' }}>Loading…</p>
        ) : (
          <UserSelector
            users={users}
            value={selectedId}
            onChange={(v) => setSelectedId(typeof v === 'string' ? v : null)}
            placeholder="Choose new owner…"
            disabled={submitting}
          />
        )}
        {error ? <p style={{ color: '#B42318', fontSize: 13, marginTop: 8 }}>{error}</p> : null}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <ActionButton text="Cancel" color="gray" enabled={!submitting} onClick={onClose} />
          <ActionButton
            text={submitting ? 'Transferring…' : 'Transfer'}
            color="black"
            enabled={!submitting && Boolean(selectedId)}
            onClick={() => void transfer()}
          />
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  minWidth: 360,
  maxWidth: 480,
  width: '100%',
  boxShadow: '0 20px 40px rgba(0,0,0,0.12)',
};

const iconBtn: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
};
