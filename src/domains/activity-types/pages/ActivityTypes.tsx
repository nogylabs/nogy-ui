import { useEffect, useState } from 'react';
import { Plus, Edit, Trash2 } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import TypeFormModal from '../components/TypeFormModal';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';

const renderIcon = (iconName?: string, size = 18, color?: string) => {
  if (!iconName) return <span style={{ fontSize: size }}>📋</span>;
  const IconComponent = (LucideIcons as any)[iconName];
  if (!IconComponent) return <span style={{ fontSize: size }}>📋</span>;
  return <IconComponent size={size} color={color || 'currentColor'} />;
};

type ActivityType = {
  id: string;
  key: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  createdAt: string;
};

export default function ActivityTypes() {
  const [types, setTypes] = useState<ActivityType[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<ActivityType | null>(null);
  const [deleteType, setDeleteType] = useState<ActivityType | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<Array<string | { label: string; href?: string }>>(
    []
  );

  useEffect(() => {
    fetchTypes();
  }, []);

  const fetchTypes = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/workspace-settings/activity-types`, { credentials: 'include' });
      const data = await response.json();
      setTypes(data);
    } catch (error) {
      console.error('Failed to fetch activity types:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (type: ActivityType) => {
    setEditingType(type);
    setModalOpen(true);
  };

  const handleCreate = () => {
    setEditingType(null);
    setModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteType) return;

    try {
      setDeleteLoading(true);
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/workspace-settings/activity-types/${deleteType.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        alert(data?.message || 'Failed to delete activity type');
        return;
      }

      setDeleteType(null);
      setDeleteWarningBullets([]);
      fetchTypes();
    } catch (error) {
      console.error('Delete error:', error);
      alert('Network error. Please try again.');
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading activity types...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600 }}>Activity Types</h2>
        <button onClick={handleCreate} style={createBtnStyle}>
          <Plus size={16} />
          <span>Add Activity Type</span>
        </button>
      </div>

      <div style={tableContainerStyle}>
        <table style={tableStyle}>
          <thead>
            <tr style={headerRowStyle}>
              <th style={headerCellStyle}>Icon</th>
              <th style={headerCellStyle}>Name</th>
              <th style={headerCellStyle}>Key</th>
              <th style={headerCellStyle}>Description</th>
              <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {types.map((type) => (
              <tr key={type.id} style={rowStyle}>
                <td style={{ ...cellStyle, textAlign: 'center' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 6, background: type.color || '#F3F4F6' }}>
                    {renderIcon(type.icon, 18, '#fff')}
                  </div>
                </td>
                <td style={cellStyle}>{type.name}</td>
                <td style={cellStyle}><code>{type.key}</code></td>
                <td style={cellStyle}>{type.description || '-'}</td>
                <td style={{ ...cellStyle, textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <ActionIconButton icon={Edit} onClick={() => handleEdit(type)} title="Edit" />
                    <ActionIconButton
                      icon={Trash2}
                      onClick={() => {
                        setDeleteType(type);
                        setDeleteWarningBullets([]);
                        const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
                        fetch(`${base}/api/workspace-settings/activity-types/${type.id}/usage`, { credentials: 'include' })
                          .then((r) => (r.ok ? r.json() : null))
                          .then((data) => {
                            const schemes: Array<{ id: string; name: string }> | undefined = data?.schemes;
                            if (!schemes || schemes.length === 0) return;
                            const bullets: Array<string | { label: string; href?: string }> = [];
                            bullets.push(`${schemes.length} Activity Type Schemes include this type`);
                            for (const s of schemes.slice(0, 8)) {
                              bullets.push({ label: s.name, href: `/settings/activity-schemes/${s.id}` });
                            }
                            setDeleteWarningBullets(bullets);
                          })
                          .catch(() => {});
                      }}
                      title="Delete"
                      color="#B42318"
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <TypeFormModal
          isOpen={modalOpen}
          onClose={() => { setModalOpen(false); setEditingType(null); }}
          onSaved={() => { setModalOpen(false); setEditingType(null); fetchTypes(); }}
          activityType={editingType}
        />
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteType)}
        title="Delete Activity Type"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Are you sure you want to delete <strong>"{deleteType?.name}"</strong>?
          </p>
        }
        itemLabel={deleteType?.name || ''}
        confirmLabel="Type the activity type name to confirm:"
        confirmPlaceholder={deleteType?.name || ''}
        confirmButtonLabel="Delete activity type"
        warningBullets={deleteWarningBullets}
        loading={deleteLoading}
        onCancel={() => {
          setDeleteType(null);
          setDeleteWarningBullets([]);
        }}
        onConfirm={handleDelete}
      />
    </div>
  );
}

const createBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px', borderRadius: 8, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, border: 'none', cursor: 'pointer' };
const tableContainerStyle: React.CSSProperties = { border: '1px solid #EAECF0', borderRadius: 12, overflow: 'hidden', background: '#fff' };
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse' };
const headerRowStyle: React.CSSProperties = { background: '#F9FAFB', borderBottom: '1px solid #EAECF0' };
const headerCellStyle: React.CSSProperties = { padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#667085', textTransform: 'uppercase', letterSpacing: '0.5px' };
const rowStyle: React.CSSProperties = { borderBottom: '1px solid #EAECF0', transition: 'background 0.15s' };
const cellStyle: React.CSSProperties = { padding: '12px 16px', fontSize: 14, color: '#344054' };
