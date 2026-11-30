import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';

export type LinkableChildCandidate = {
  id: string;
  name: string;
  slug: string;
  type: string;
  selectable: boolean;
  reason: string | null;
};

type Props = {
  isOpen: boolean;
  portfolioId: string;
  portfolioName?: string;
  onClose: () => void;
  onLinked?: () => void;
};

export default function LinkChildWorkspaceModal({
  isOpen,
  portfolioId,
  portfolioName,
  onClose,
  onLinked,
}: Props) {
  const [items, setItems] = useState<LinkableChildCandidate[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState('');

  useCancelOnEscape(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedId(null);
    setError('');
    setFetching(true);
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    const token = localStorage.getItem('token');
    const headers: HeadersInit = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    fetch(`${base}/api/workspaces/${portfolioId}/linkable-child-candidates`, {
      credentials: 'include',
      headers,
    })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data?.message || 'Failed to load candidates');
        setItems(Array.isArray(data?.items) ? data.items : []);
      })
      .catch((e) => {
        setItems([]);
        setError(e instanceof Error ? e.message : 'Failed to load candidates');
      })
      .finally(() => setFetching(false));
  }, [isOpen, portfolioId]);

  const selectable = useMemo(() => items.filter((i) => i.selectable), [items]);
  const blocked = useMemo(() => items.filter((i) => !i.selectable), [items]);
  const selectedBlocked = useMemo(
    () => items.find((i) => i.id === selectedId && !i.selectable),
    [items, selectedId],
  );

  const selectorOptions: WorkspaceSelectorOption[] = selectable.map((i) => ({
    id: i.id,
    name: i.name,
    slug: i.slug,
    type: i.type,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedId) {
      setError('Select a workspace to link');
      return;
    }
    const cand = items.find((i) => i.id === selectedId);
    if (!cand?.selectable) {
      setError(cand?.reason || 'That workspace cannot be linked');
      return;
    }
    setLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${base}/api/workspaces/${selectedId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify({ parentId: portfolioId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || 'Failed to link workspace');
        setLoading(false);
        return;
      }
      setLoading(false);
      onLinked?.();
      onClose();
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>Link existing workspace</h3>
          <button type="button" onClick={onClose} style={closeBtnStyle} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
          {error ? <div style={errorStyle}>{error}</div> : null}

          <div style={{ fontSize: 13, color: '#667085', lineHeight: 1.45 }}>
            Link an orphan workspace (no parent) under{' '}
            <strong style={{ color: '#111827' }}>{portfolioName || 'this portfolio'}</strong>. Only
            workspaces you own or manage are listed (admins see all).
          </div>

          <div>
            <label style={labelStyle}>Workspace *</label>
            {fetching ? (
              <div style={{ fontSize: 13, color: '#667085' }}>Loading…</div>
            ) : (
              <WorkspaceSelector
                workspaces={selectorOptions}
                value={selectedId}
                onChange={(id) => setSelectedId(id)}
                placeholder="Search orphan workspaces…"
                allowedTypes="ANY"
                disabled={loading || selectable.length === 0}
                allowClear
                maxResults={24}
                minVisibleOptions={5}
              />
            )}
            {selectable.length === 0 && !fetching ? (
              <div style={{ fontSize: 12, color: '#667085', marginTop: 6 }}>
                No linkable orphan workspaces available.
              </div>
            ) : null}
            {selectedBlocked?.reason ? (
              <div style={{ fontSize: 12, color: '#B54708', marginTop: 6 }}>{selectedBlocked.reason}</div>
            ) : null}
          </div>

          {blocked.length > 0 ? (
            <div
              style={{
                border: '1px solid #FEF0C7',
                background: '#FFFAEB',
                borderRadius: 8,
                padding: 12,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, color: '#93370D', marginBottom: 8 }}>
                Not selectable (scheme overlap)
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8 }}>
                {blocked.map((b) => (
                  <li key={b.id} style={{ fontSize: 12, color: '#7A2E0E', lineHeight: 1.4 }}>
                    <strong>
                      {b.name} ({b.slug})
                    </strong>
                    {b.reason ? ` — ${b.reason}` : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" onClick={onClose} style={cancelBtnStyle} disabled={loading}>
              Cancel
            </button>
            <button type="submit" style={submitBtnStyle} disabled={loading || !selectedId}>
              {loading ? 'Linking…' : 'Link workspace'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: '90%',
  maxWidth: 520,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
  maxHeight: '90vh',
  // Keep overflow visible so WorkspaceSelector dropdown can grow (≥5 rows) without clipping.
  overflow: 'visible',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 20,
};

const closeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 500,
  color: '#344054',
  marginBottom: 6,
};

const errorStyle: React.CSSProperties = {
  padding: '10px 12px',
  borderRadius: 8,
  background: '#FEF3F2',
  color: '#B42318',
  fontSize: 13,
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '10px 14px',
  borderRadius: 8,
  border: '1px solid #D0D5DD',
  background: '#fff',
  cursor: 'pointer',
  fontSize: 14,
};

const submitBtnStyle: React.CSSProperties = {
  padding: '10px 14px',
  borderRadius: 8,
  border: 'none',
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
  cursor: 'pointer',
  fontSize: 14,
  fontWeight: 500,
};
