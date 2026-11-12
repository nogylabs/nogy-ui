import { useCallback, useEffect, useState } from 'react';
import { Database } from 'lucide-react';
import SettingsListCheckbox from '../../../shared/components/settings/SettingsListCheckbox';

type WorkspaceOption = {
  id: string;
  name: string;
  slug: string;
  type: string;
};

type Props = {
  disabled?: boolean;
  /** When true, omit outer card chrome (for column layout inside Workspace settings). */
  embedded?: boolean;
};

export default function SearchReindexSection({ disabled, embedded = false }: Props) {
  const [modalOpen, setModalOpen] = useState(false);
  const [workspaces, setWorkspaces] = useState<WorkspaceOption[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loadingList, setLoadingList] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, currentName: '' });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apiBase = () => (window as any)._env_?.REACT_APP_API_BASE_URL as string;

  const loadWorkspaces = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const token = localStorage.getItem('token');
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${apiBase()}/api/workspaces`, { credentials: 'include', headers });
      if (!res.ok) throw new Error('Failed to load workspaces');
      const data = (await res.json()) as WorkspaceOption[] | { workspaces?: WorkspaceOption[] };
      const list = Array.isArray(data) ? data : Array.isArray(data.workspaces) ? data.workspaces : [];
      setWorkspaces(list);
      setSelected(new Set(list.map((w) => w.id)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load workspaces');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (modalOpen) void loadWorkspaces();
  }, [modalOpen, loadWorkspaces]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === workspaces.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(workspaces.map((w) => w.id)));
    }
  };

  const runReindex = async () => {
    const ids = [...selected];
    if (ids.length === 0) return;

    setRunning(true);
    setError(null);
    setMessage(null);
    setProgress({ done: 0, total: ids.length, currentName: '' });

    const token = localStorage.getItem('token');
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    try {
      for (let i = 0; i < ids.length; i++) {
        const ws = workspaces.find((w) => w.id === ids[i]);
        setProgress({ done: i, total: ids.length, currentName: ws?.name ?? ids[i] });

        const res = await fetch(`${apiBase()}/api/search/reindex`, {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ workspaceIds: [ids[i]] }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error((body as { error?: string }).error || `Reindex failed (${res.status})`);
        }
      }

      setProgress({ done: ids.length, total: ids.length, currentName: '' });
      setMessage(`Reindexed ${ids.length} workspace${ids.length === 1 ? '' : 's'}.`);
      setTimeout(() => {
        setModalOpen(false);
        setRunning(false);
      }, 1200);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reindex failed');
      setRunning(false);
    }
  };

  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  const content = (
    <>
      {!embedded ? <h3 style={sectionTitleStyle}>Search indexing</h3> : null}
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 12, marginTop: embedded ? 0 : undefined }}>
        Rebuild plain-text search excerpts for activities and wiki pages after enabling FTS or restoring data.
      </p>
      <button
        type="button"
        style={btnStyle}
        disabled={disabled}
        onClick={() => {
          setModalOpen(true);
          setMessage(null);
          setError(null);
        }}
      >
        <Database size={16} />
        Reindex
      </button>
    </>
  );

  return (
    <>
      {embedded ? <div>{content}</div> : <div style={sectionStyle}>{content}</div>}

      {modalOpen && (
        <div style={overlayStyle}>
          <div style={modalStyle}>
            <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 600 }}>Reindex search excerpts</h3>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#667085' }}>
              Select workspaces to rebuild activity and wiki search excerpts.
            </p>

            {loadingList && <p style={{ fontSize: 13, color: '#667085' }}>Loading workspaces…</p>}

            {!loadingList && !running && (
              <>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 13 }}>
                  <SettingsListCheckbox
                    checked={workspaces.length > 0 && selected.size === workspaces.length}
                    indeterminate={selected.size > 0 && selected.size < workspaces.length}
                    onChange={() => toggleAll()}
                    aria-label="Select all workspaces"
                  />
                  Select all
                </label>
                <div style={listStyle}>
                  {workspaces.map((w) => (
                    <label key={w.id} style={rowStyle}>
                      <SettingsListCheckbox
                        checked={selected.has(w.id)}
                        onChange={() => toggle(w.id)}
                        aria-label={`Select ${w.name}`}
                      />
                      <span style={{ fontWeight: 500 }}>{w.name}</span>
                      <span style={{ color: '#667085', fontSize: 12 }}>{w.slug}</span>
                    </label>
                  ))}
                </div>
              </>
            )}

            {running && (
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 13, marginBottom: 8, color: '#344054' }}>
                  {progress.done} / {progress.total}
                  {progress.currentName ? ` — ${progress.currentName}` : progress.done === progress.total ? ' — Done' : ''}
                </div>
                <div style={barTrackStyle}>
                  <div style={{ ...barFillStyle, width: `${pct}%` }} />
                </div>
              </div>
            )}

            {error && <p style={{ color: '#B42318', fontSize: 13, marginTop: 12 }}>{error}</p>}
            {message && <p style={{ color: '#027A48', fontSize: 13, marginTop: 12 }}>{message}</p>}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              {!running && (
                <button type="button" style={secondaryBtnStyle} onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
              )}
              {!running && (
                <button
                  type="button"
                  style={btnStyle}
                  disabled={selected.size === 0}
                  onClick={() => void runReindex()}
                >
                  Confirm
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const sectionStyle: React.CSSProperties = {
  marginBottom: 32,
  padding: 20,
  border: '1px solid #EAECF0',
  borderRadius: 12,
  background: 'var(--ng-surface-panel, #fff)',
};

const sectionTitleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 600, marginBottom: 16, color: '#344054' };

const btnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 14px',
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
  border: 'none',
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const secondaryBtnStyle: React.CSSProperties = {
  padding: '8px 14px',
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  cursor: 'pointer',
};

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.4)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: 'min(480px, 92vw)',
  maxHeight: '80vh',
  overflow: 'auto',
  boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
};

const listStyle: React.CSSProperties = {
  maxHeight: 240,
  overflow: 'auto',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: 8,
};

const rowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 4px',
  fontSize: 13,
};

const barTrackStyle: React.CSSProperties = {
  height: 8,
  background: '#EAECF0',
  borderRadius: 4,
  overflow: 'hidden',
};

const barFillStyle: React.CSSProperties = {
  height: '100%',
  background: 'var(--ng-primary, #111827)',
  transition: 'width 0.2s ease',
};
