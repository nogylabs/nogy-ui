import { useEffect, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';

type FieldScheme = {
  id: string;
  name: string;
  description?: string;
  fields: Array<{
    id: string;
    field: {
      id: string;
      key: string;
      name: string;
      type: string;
      isSystem: boolean;
    };
    required: boolean;
    hidden: boolean;
  }>;
  _count: {
    screens: number;
  };
  updatedAt: string;
};

export default function ActivityFieldSchemes() {
  const navigate = useNavigate();
  const [schemes, setSchemes] = useState<FieldScheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<FieldScheme | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<Array<string | { label: string; href?: string }>>(
    []
  );

  useEffect(() => {
    fetchSchemes();
  }, []);

  const fetchSchemes = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/field-schemes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch schemes');
      const data = await response.json();
      setSchemes(data);
    } catch (error) {
      console.error('Failed to fetch schemes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;

    try {
      setDeleteLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/field-schemes/${deleteModal.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error);
      }

      setDeleteModal(null);
      setDeleteWarningBullets([]);
      fetchSchemes();
    } catch (error: any) {
      console.error('Failed to delete scheme:', error);
      alert(error.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const renderFields = (fields: FieldScheme['fields']) => {
    const systemFields = fields.filter(f => f.field.isSystem);
    const customFields = fields.filter(f => !f.field.isSystem);

    return (
      <div style={{ fontSize: 13, color: '#344054' }}>
        <div style={{ color: '#10B981', fontWeight: 500, marginBottom: 4 }}>
          System: {systemFields.map(f => f.field.name).join(', ')}
        </div>
        {customFields.length > 0 && (
          <div style={{ color: '#667085' }}>
            Custom: {customFields.map(f => f.field.name).join(', ')}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={{ fontSize: 14, color: '#667085' }}>Loading...</div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 600, marginBottom: 8 }}>Activity Field Schemes</h2>
          <p style={{ fontSize: 14, color: '#667085' }}>
            Group fields into reusable schemes for different workspace configurations
          </p>
        </div>
        <button onClick={() => navigate('/settings/activity-field-schemes/new')} style={createBtnStyle}>
          <Plus size={16} />
          Create Field Scheme
        </button>
      </div>

      {schemes.length === 0 ? (
        <div style={emptyStyle}>
          <p style={{ fontSize: 14, color: '#667085', marginBottom: 16 }}>
            No field schemes yet. Create one to group fields for your workspaces.
          </p>
          <button onClick={() => navigate('/settings/activity-field-schemes/new')} style={createBtnStyle}>
            <Plus size={16} />
            Create Field Scheme
          </button>
        </div>
      ) : (
        <div style={tableContainerStyle}>
          <table style={tableStyle}>
            <thead>
              <tr style={theadRowStyle}>
                <th style={thStyle}>Name</th>
                <th style={thStyle}>Fields</th>
                <th style={{ ...thStyle, width: 140 }}>Updated</th>
                <th style={{ ...thStyle, width: 100, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {schemes.map((scheme) => (
                <tr key={scheme.id} style={tbodyRowStyle}>
                  <td style={tdStyle}>
                    <div style={{ fontWeight: 500, color: '#111827' }}>{scheme.name}</div>
                    {scheme.description && (
                      <div style={{ fontSize: 12, color: '#667085', marginTop: 2 }}>
                        {scheme.description}
                      </div>
                    )}
                  </td>
                  <td style={tdStyle}>
                    {renderFields(scheme.fields)}
                  </td>
                  <td style={tdStyle}>
                    <div style={{ fontSize: 13, color: '#667085' }}>
                      {new Date(scheme.updatedAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <ActionIconButton icon={Pencil} onClick={() => navigate(`/settings/activity-field-schemes/${scheme.id}`)} title="Edit" />
                      <ActionIconButton
                        icon={Trash2}
                        onClick={() => {
                          setDeleteModal(scheme);
                          setDeleteWarningBullets([]);
                          const token = localStorage.getItem('token');
                          fetch(`${base}/api/workspace-settings/field-schemes/${scheme.id}/usage`, {
                            headers: { Authorization: `Bearer ${token}` },
                          })
                            .then((r) => (r.ok ? r.json() : null))
                            .then((data) => {
                              const total: number | undefined = data?.total;
                              const workspaces: Array<{ id: string; name: string; slug: string }> | undefined = data?.workspaces;
                              if (typeof total !== 'number' || total <= 0) return;
                              const bullets: Array<string | { label: string; href?: string }> = [];
                              bullets.push(`${total} workspaces are using this scheme`);
                              for (const w of (workspaces || []).slice(0, 8)) {
                                bullets.push({ label: `${w.name} (${w.slug})`, href: `/workspaces/${w.id}/activities` });
                              }
                              setDeleteWarningBullets(bullets);
                            })
                            .catch(() => {});
                        }}
                        title={scheme._count.screens > 0 ? 'In use by screens' : 'Delete'}
                        color="#B42318"
                        disabled={scheme._count.screens > 0}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteModal)}
        title="Delete Field Scheme"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Delete <strong>"{deleteModal?.name}"</strong>?
          </p>
        }
        itemLabel={deleteModal?.name || ''}
        confirmLabel="Type the field scheme name to confirm:"
        confirmPlaceholder={deleteModal?.name || ''}
        confirmButtonLabel="Delete scheme"
        warningBullets={deleteWarningBullets}
        loading={deleteLoading}
        onCancel={() => {
          setDeleteModal(null);
          setDeleteWarningBullets([]);
        }}
        onConfirm={handleDelete}
      />
    </div>
  );
}

// Styles
const containerStyle: React.CSSProperties = {
  padding: '24px 32px',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  marginBottom: 24,
};

const createBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 16px',
  background: '#111827',
  color: '#fff',
  border: 'none',
  borderRadius: 6,
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const emptyStyle: React.CSSProperties = {
  padding: '48px 24px',
  textAlign: 'center',
  background: '#F9FAFB',
  borderRadius: 8,
  border: '1px dashed #EAECF0',
};

const tableContainerStyle: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  overflow: 'hidden',
};

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
};

const theadRowStyle: React.CSSProperties = {
  background: '#F9FAFB',
  borderBottom: '1px solid #EAECF0',
};

const thStyle: React.CSSProperties = {
  padding: '12px 16px',
  textAlign: 'left',
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};

const tbodyRowStyle: React.CSSProperties = {
  borderBottom: '1px solid #EAECF0',
};

const tdStyle: React.CSSProperties = {
  padding: '16px',
  fontSize: 14,
  color: '#344054',
};


// (Delete modal styles removed; using shared ConfirmDeleteModal)
