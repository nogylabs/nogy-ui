import { FormEvent, useEffect, useState } from 'react';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../../shared/components/WorkspaceSelector';
import SettingsModalFrame, {
  settingsModalCancelBtnStyle,
  settingsModalFooterStyle,
  settingsModalInputStyle,
  settingsModalLabelStyle,
  settingsModalSubmitBtnStyle,
  settingsModalTextareaStyle,
} from '../../../../shared/components/settings/SettingsModalFrame';
import { authHeaders, getApiBase } from '../../api/challenges.api';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
};

export default function CreateChallengeModal({ isOpen, onClose, onCreated }: Props) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setCode('');
    setName('');
    setDescription('');
    setWorkspaceId(null);
    setError('');
    fetch(`${getApiBase()}/api/workspaces`, { headers: authHeaders(), credentials: 'include' })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setWorkspaces(
          list.map((w: { id: string; name: string; slug: string; type: string }) => ({
            id: w.id,
            name: w.name,
            slug: w.slug,
            type: w.type,
          })),
        );
      })
      .catch(() => setWorkspaces([]));
  }, [isOpen]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !code.trim() || !workspaceId) {
      setError('Name, code, and workspace are required');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${getApiBase()}/api/admin/challenges`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim() || null,
          workspaceId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Failed to create challenge');
        return;
      }
      onCreated();
      onClose();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SettingsModalFrame isOpen={isOpen} title="Create Challenge" onClose={onClose}>
      <form onSubmit={onSubmit}>
        {error ? (
          <div style={{ marginBottom: 12, padding: 10, background: '#FEF3F2', color: '#B42318', borderRadius: 8, fontSize: 13 }}>
            {error}
          </div>
        ) : null}

        <div style={{ marginBottom: 16 }}>
          <label style={settingsModalLabelStyle}>Name *</label>
          <input
            style={settingsModalInputStyle}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="WiQU AI Driven Development Challenge"
            disabled={loading}
            required
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={settingsModalLabelStyle}>Code *</label>
          <input
            style={settingsModalInputStyle}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ACE-DUBLIN-2026"
            disabled={loading}
            required
          />
          <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>Human-readable admin identifier (uppercase)</div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={settingsModalLabelStyle}>Workspace *</label>
          <WorkspaceSelector
            workspaces={workspaces}
            value={workspaceId}
            onChange={setWorkspaceId}
            placeholder="Search workspaces..."
            allowedTypes="ANY"
            disabled={loading}
            allowClear
          />
          <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
            Challenge activities and scoring run in this workspace
          </div>
        </div>

        <div style={{ marginBottom: 8 }}>
          <label style={settingsModalLabelStyle}>Description</label>
          <textarea
            style={settingsModalTextareaStyle}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Optional description for presenters"
            disabled={loading}
          />
        </div>

        <div style={settingsModalFooterStyle}>
          <button type="button" style={settingsModalCancelBtnStyle} onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" style={settingsModalSubmitBtnStyle} disabled={loading}>
            {loading ? 'Creating…' : 'Create Challenge'}
          </button>
        </div>
      </form>
    </SettingsModalFrame>
  );
}
