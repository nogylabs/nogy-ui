import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import WorkspaceForm from './WorkspaceForm';
import { type UserSelectorOption } from '../../../shared/components/UserSelector';

type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  type: string;
};

interface EditWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
  workspace: WorkspaceSummary | null;
}

type WorkspaceListItem = {
  id: string;
  name: string;
  slug: string;
  type: string;
};

type WorkspaceDetail = {
  id: string;
  name: string;
  slug: string;
  type: string;
  parentId: string | null;
  description: string | null;
  visibility?: 'OPEN' | 'PRIVATE';
  lifecycleStatus?: 'ACTIVE' | 'ARCHIVED';
  owner: { id: string; fullName: string | null; email: string } | null;
};

export default function EditWorkspaceModal({ isOpen, onClose, onUpdated, workspace }: EditWorkspaceModalProps) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [type, setType] = useState<string>('DEVELOPMENT');
  const [description, setDescription] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [parentId, setParentId] = useState('');
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  const [users, setUsers] = useState<UserSelectorOption[]>([]);
  const [workspaceOptions, setWorkspaceOptions] = useState<WorkspaceListItem[]>([]);
  const [isPrivateWorkspace, setIsPrivateWorkspace] = useState(false);

  useEffect(() => {
    if (!isOpen || !workspace?.id) return;

    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    const token = localStorage.getItem('token');
    const headers: HeadersInit = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    setDetailLoading(true);
    setError('');

    fetch(`${base}/api/workspaces/${workspace.id}`, { credentials: 'include', headers })
      .then((r) => {
        if (!r.ok) throw new Error('Failed to load workspace');
        return r.json();
      })
      .then((data: WorkspaceDetail) => {
        setName(data.name);
        setKey(data.slug);
        setType(data.type);
        setDescription(data.description || '');
        setParentId(data.parentId || '');
        setOwnerId(data.owner?.id || '');
        setIsPrivateWorkspace(data.visibility === 'PRIVATE');
      })
      .catch((err) => {
        console.error(err);
        setError('Failed to load workspace details');
      })
      .finally(() => setDetailLoading(false));

    fetch(`${base}/api/system/users`, { credentials: 'include', headers })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]));

    fetch(`${base}/api/workspaces`, { credentials: 'include', headers })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setWorkspaceOptions(Array.isArray(data) ? data : []))
      .catch(() => setWorkspaceOptions([]));
  }, [isOpen, workspace?.id]);

  const availableParents = workspaceOptions.filter((w) => {
    if (w.id === workspace?.id) return false;
    if (type === 'DEVELOPMENT') {
      return w.type === 'PORTFOLIO';
    }
    if (type === 'PROGRAM') {
      return w.type === 'PORTFOLIO';
    }
    return false;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!workspace) return;

    if (!name || !key) {
      setError('Name and Key are required');
      return;
    }
    if (!/^[A-Z0-9]{1,12}$/.test(key)) {
      setError('Key must be uppercase letters and numbers only, max 12 characters');
      return;
    }
    if (!ownerId) {
      setError('Owner is required');
      return;
    }

    setLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const body: Record<string, unknown> = {
        name,
        key,
        description,
        ownerId,
        visibility: isPrivateWorkspace ? 'PRIVATE' : 'OPEN',
      };
      if (type === 'DEVELOPMENT' || type === 'PROGRAM') {
        body.parentId = parentId || null;
      }

      const response = await fetch(`${base}/api/workspaces/${workspace.id}`, {
        method: 'PATCH',
        headers,
        credentials: 'include',
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data?.message || 'Failed to update workspace');
        setLoading(false);
        return;
      }

      setLoading(false);
      onUpdated?.();
      onClose();
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  };

  if (!isOpen || !workspace) return null;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>Edit Workspace</h3>
          <button type="button" onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        {detailLoading ? (
          <div style={{ padding: 24, color: '#667085' }}>Loading…</div>
        ) : (
          <WorkspaceForm
            name={name}
            onNameChange={setName}
            workspaceKey={key}
            onKeyChange={setKey}
            type={type}
            onTypeChange={setType}
            typeDisabled
            isPrivateWorkspace={isPrivateWorkspace}
            onIsPrivateWorkspaceChange={setIsPrivateWorkspace}
            description={description}
            onDescriptionChange={setDescription}
            parentId={parentId}
            onParentIdChange={setParentId}
            availableParents={availableParents}
            users={users}
            selectedUserId={ownerId || null}
            onSelectUserId={(value) => setOwnerId(value || '')}
            error={error}
            loading={loading}
            onSubmit={handleSubmit}
            onCancel={onClose}
            submitLabel="Save Changes"
            submitLoadingLabel="Saving..."
          />
        )}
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
  maxWidth: 500,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
  maxHeight: '90vh',
  overflow: 'auto',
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
