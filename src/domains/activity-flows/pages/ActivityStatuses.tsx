import { useEffect, useState } from 'react';
import { Plus, Edit, Trash2 } from 'lucide-react';
import StatusFormModal from '../components/StatusFormModal';
import StatusDeleteModal from '../components/StatusDeleteModal';

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: 'TODO' | 'IN_PROGRESS' | 'DONE';
  color?: string;
  defaultDescription: string;
  createdAt: string;
  _count?: { nodes: number };
};

const STATUS_COLORS = {
  gray: { background: '#F5F5F5', text: '#666666' },
  blue: { background: '#DAE8FC', text: '#6C8EBF' },
  green: { background: '#D5E8D4', text: '#82B366' },
};

export default function ActivityStatuses() {
  const [statuses, setStatuses] = useState<ActivityStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStatus, setEditingStatus] = useState<ActivityStatus | null>(null);
  const [deleteModal, setDeleteModal] = useState<{
    status: ActivityStatus;
    flows: Array<{ id: string; name: string; version: number }>;
  } | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<'TODO' | 'IN_PROGRESS' | 'DONE'>('TODO');
  const [color, setColor] = useState('gray');
  const [defaultDescription, setDefaultDescription] = useState('');
  const [error, setError] = useState('');
  const [duplicateError, setDuplicateError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editStatusFlows, setEditStatusFlows] = useState<Array<{ id: string; name: string; version: number }>>([]);

  useEffect(() => {
    fetchStatuses();
  }, []);

  const fetchStatuses = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-statuses`, {
        credentials: 'include',
        headers,
      });

      if (!response.ok) throw new Error('Failed to fetch statuses');
      const data = await response.json();
      setStatuses(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch statuses:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingStatus(null);
    setName('');
    setCategory('TODO');
    setColor('gray');
    setDefaultDescription('');
    setError('');
    setDuplicateError('');
    setModalOpen(true);
  };

  const handleEdit = async (status: ActivityStatus) => {
    setEditingStatus(status);
    setName(status.name);
    setCategory(status.category);
    setColor(status.color || 'gray');
    setDefaultDescription(status.defaultDescription);
    setError('');
    setDuplicateError('');

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-statuses/${status.id}/usage`, {
        credentials: 'include',
        headers,
      });

      if (response.ok) {
        const { flows } = await response.json();
        setEditStatusFlows(flows || []);
      } else {
        setEditStatusFlows([]);
      }
    } catch (error) {
      console.error('Error fetching status usage:', error);
      setEditStatusFlows([]);
    }

    setModalOpen(true);
  };

  const checkDuplicate = (statusName: string) => {
    if (!statusName.trim()) {
      setDuplicateError('');
      return;
    }

    const generatedKey = statusName.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const duplicate = statuses.find(s =>
      s.key === generatedKey && (!editingStatus || s.id !== editingStatus.id)
    );

    if (duplicate) {
      setDuplicateError(`A status with this name already exists: "${duplicate.name}"`);
    } else {
      setDuplicateError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const url = editingStatus
        ? `${base}/api/workspace-settings/activity-statuses/${editingStatus.id}`
        : `${base}/api/workspace-settings/activity-statuses`;

      const method = editingStatus ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers,
        credentials: 'include',
        body: JSON.stringify({ name, category, color, defaultDescription }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data?.message || 'Failed to save status');
        setSubmitting(false);
        return;
      }

      setModalOpen(false);
      fetchStatuses();
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClick = async (status: ActivityStatus) => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-statuses/${status.id}/usage`, {
        credentials: 'include',
        headers,
      });

      if (!response.ok) {
        alert('Failed to check status usage');
        return;
      }

      const { flows } = await response.json();
      setDeleteModal({ status, flows: flows || [] });
    } catch (error) {
      console.error('Error checking status usage:', error);
      alert('Network error. Please try again.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteModal) return;

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-statuses/${deleteModal.status.id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        alert(data?.message || 'Failed to delete status');
        return;
      }

      setDeleteModal(null);
      fetchStatuses();
    } catch (error) {
      console.error('Delete error:', error);
      alert('Network error. Please try again.');
    }
  };

  const getColorStyle = (colorKey: string) => {
    const colorDef = STATUS_COLORS[colorKey as keyof typeof STATUS_COLORS] || STATUS_COLORS.gray;
    return { background: colorDef.background, color: colorDef.text };
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading activity statuses...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600 }}>Activity Statuses</h2>
        <button onClick={handleCreate} style={createBtnStyle}>
          <Plus size={16} />
          <span>Create Status</span>
        </button>
      </div>

      <p style={{ fontSize: 14, color: '#667085', marginBottom: 20 }}>
        Activity statuses define the available states for activities in workflows.
        Create and manage custom statuses with categories and colors.
      </p>

      {statuses.length === 0 ? (
        <div style={emptyStateStyle}>
          <p style={{ fontSize: 16, fontWeight: 500, marginBottom: 8 }}>No statuses yet</p>
          <p style={{ fontSize: 14, color: '#667085', marginBottom: 16 }}>
            Create your first activity status to use in workflows.
          </p>
          <button onClick={handleCreate} style={createBtnStyle}>
            <Plus size={16} />
            <span>Create Status</span>
          </button>
        </div>
      ) : (
        <div style={tableContainerStyle}>
          <table style={tableStyle}>
            <thead>
              <tr style={headerRowStyle}>
                <th style={headerCellStyle}>Status</th>
                <th style={headerCellStyle}>Key</th>
                <th style={headerCellStyle}>Category</th>
                <th style={headerCellStyle}>Description</th>
                <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {statuses.map((status) => (
                <tr key={status.id} style={rowStyle}>
                  <td style={cellStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ ...statusBadgeStyle, ...getColorStyle(status.color || 'gray') }}>
                        {status.name}
                      </div>
                    </div>
                  </td>
                  <td style={cellStyle}>
                    <code style={{ fontSize: 12, color: '#667085' }}>{status.key}</code>
                  </td>
                  <td style={cellStyle}>
                    <span style={categoryBadgeStyle}>{status.category}</span>
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontSize: 13, color: '#667085', maxWidth: 300 }}>
                      {status.defaultDescription || '-'}
                    </div>
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button onClick={() => handleEdit(status)} style={iconBtnStyle} title="Edit status">
                        <Edit size={16} />
                      </button>
                      <button onClick={() => handleDeleteClick(status)} style={deleteBtnStyle} title="Delete status">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {deleteModal && (
        <StatusDeleteModal
          status={deleteModal.status}
          flows={deleteModal.flows}
          onClose={() => setDeleteModal(null)}
          onConfirm={handleDeleteConfirm}
        />
      )}

      {modalOpen && (
        <StatusFormModal
          editingStatus={editingStatus}
          name={name}
          category={category}
          color={color}
          defaultDescription={defaultDescription}
          error={error}
          duplicateError={duplicateError}
          submitting={submitting}
          editStatusFlows={editStatusFlows}
          statuses={statuses}
          onNameChange={(val) => {
            setName(val);
            checkDuplicate(val);
          }}
          onCategoryChange={setCategory}
          onColorChange={setColor}
          onDescriptionChange={setDefaultDescription}
          onSubmit={handleSubmit}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

const createBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px', borderRadius: 8, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, border: 'none', cursor: 'pointer' };
const emptyStateStyle: React.CSSProperties = { border: '1px dashed #EAECF0', borderRadius: 12, padding: 48, textAlign: 'center', background: '#FAFBFC' };
const tableContainerStyle: React.CSSProperties = { border: '1px solid #EAECF0', borderRadius: 12, overflow: 'hidden', background: '#fff' };
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse' };
const headerRowStyle: React.CSSProperties = { background: '#F9FAFB', borderBottom: '1px solid #EAECF0' };
const headerCellStyle: React.CSSProperties = { padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#667085', textTransform: 'uppercase', letterSpacing: '0.5px' };
const rowStyle: React.CSSProperties = { borderBottom: '1px solid #EAECF0', transition: 'background 0.15s' };
const cellStyle: React.CSSProperties = { padding: '12px 16px', fontSize: 14, color: '#344054' };
const statusBadgeStyle: React.CSSProperties = { display: 'inline-block', padding: '4px 12px', borderRadius: 6, fontSize: 13, fontWeight: 500 };
const categoryBadgeStyle: React.CSSProperties = { display: 'inline-block', padding: '2px 8px', borderRadius: 12, background: '#F2F4F7', color: '#344054', fontSize: 12, fontWeight: 500 };
const iconBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 6, color: '#667085', display: 'flex', alignItems: 'center', borderRadius: 6 };
const deleteBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 6, color: '#B42318', display: 'flex', alignItems: 'center', borderRadius: 6 };
