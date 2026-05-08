import { useEffect, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Copy, Trash2 } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';

type ActivityFlowSchema = {
  id: string;
  name: string;
  activityTypeScheme: {
    id: string;
    name: string;
  };
  assignments: Array<{
    id: string;
    activityType: {
      id: string;
      key: string;
      name: string;
      icon: string;
      color: string;
    };
    flow: {
      id: string;
      name: string;
      latestPublishedVersionNumber: number;
    };
  }>;
  updatedAt: string;
};

export default function ActivityFlowSchemes() {
  const navigate = useNavigate();
  const [schemas, setSchemas] = useState<ActivityFlowSchema[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<ActivityFlowSchema | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<Array<string | { label: string; href?: string }>>(
    []
  );

  useEffect(() => {
    fetchSchemas();
  }, []);

  const fetchSchemas = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-flow-schemas`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error('Failed to fetch flow schemas');

      const data = await response.json();
      setSchemas(data);
    } catch (error) {
      console.error('Failed to fetch flow schemas:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClone = async (schemaId: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-flow-schemas/${schemaId}/clone`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error('Failed to clone flow schema');

      const cloned = await response.json();
      // Navigate to edit page with cloned schema
      navigate(`/settings/activity-flow-schemes/${cloned.id}`);
    } catch (error) {
      console.error('Failed to clone flow schema:', error);
      alert('Failed to clone flow schema');
    }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;

    try {
      setDeleteLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-flow-schemas/${deleteModal.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to delete flow schema');
      }

      setDeleteModal(null);
      setDeleteWarningBullets([]);
      fetchSchemas();
    } catch (error: any) {
      console.error('Failed to delete flow schema:', error);
      alert(error.message || 'Failed to delete flow schema');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Helper to render Lucide icon dynamically
  const renderIcon = (iconName?: string, size = 18, color?: string) => {
    if (!iconName) return <span style={{ fontSize: size }}>📋</span>;
    
    const IconComponent = (LucideIcons as any)[iconName];
    if (!IconComponent) return <span style={{ fontSize: size }}>📋</span>;
    
    return <IconComponent size={size} color={color || 'currentColor'} />;
  };

  const renderMappings = (assignments: ActivityFlowSchema['assignments']) => {
    return (
      <div style={{ fontSize: 13, color: '#344054' }}>
        {assignments.map((assignment, index) => (
          <div key={assignment.id} style={{ marginBottom: 4 }}>
            <span style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: 4,
            }}>
              {renderIcon(assignment.activityType.icon, 14, assignment.activityType.color)}
              <span style={{ fontWeight: 500 }}>{assignment.activityType.name}</span>
              <span style={{ color: '#667085' }}>→</span>
              <span>{assignment.flow.name} (v{assignment.flow.latestPublishedVersionNumber})</span>
            </span>
          </div>
        ))}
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
          <h2 style={{ fontSize: 24, fontWeight: 600, marginBottom: 8 }}>Activity Flow Schemes</h2>
          <p style={{ fontSize: 14, color: '#667085' }}>
            Map activity types to workflows for different workspace configurations
          </p>
        </div>
        <button onClick={() => navigate('/settings/activity-flow-schemes/new')} style={createBtnStyle}>
          <Plus size={16} />
          Create Flow Scheme
        </button>
      </div>

      {schemas.length === 0 ? (
        <div style={emptyStyle}>
          <p style={{ fontSize: 14, color: '#667085', marginBottom: 16 }}>
            No flow schemes yet. Create one to map activity types to workflows.
          </p>
          <button onClick={() => navigate('/settings/activity-flow-schemes/new')} style={createBtnStyle}>
            <Plus size={16} />
            Create Flow Scheme
          </button>
        </div>
      ) : (
        <div style={tableContainerStyle}>
          <table style={tableStyle}>
            <thead>
              <tr style={theadRowStyle}>
                <th style={thStyle}>Name</th>
                <th style={thStyle}>Activity Type Scheme</th>
                <th style={thStyle}>Mappings</th>
                <th style={{ ...thStyle, width: 140 }}>Updated</th>
                <th style={{ ...thStyle, width: 120, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {schemas.map((schema) => (
                <tr key={schema.id} style={tbodyRowStyle}>
                  <td style={tdStyle}>
                    <div style={{ fontWeight: 500, color: '#111827' }}>{schema.name}</div>
                  </td>
                  <td style={tdStyle}>
                    <div style={{ color: '#344054' }}>{schema.activityTypeScheme.name}</div>
                  </td>
                  <td style={tdStyle}>
                    {renderMappings(schema.assignments)}
                  </td>
                  <td style={tdStyle}>
                    <div style={{ fontSize: 13, color: '#667085' }}>
                      {new Date(schema.updatedAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <ActionIconButton icon={Pencil} onClick={() => navigate(`/settings/activity-flow-schemes/${schema.id}`)} title="Edit" />
                      <ActionIconButton icon={Copy} onClick={() => handleClone(schema.id)} title="Clone" />
                      <ActionIconButton
                        icon={Trash2}
                        onClick={() => {
                          setDeleteModal(schema);
                          setDeleteWarningBullets([]);
                          const token = localStorage.getItem('token');
                          fetch(`${base}/api/workspace-settings/activity-flow-schemas/${schema.id}/usage`, {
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
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteModal)}
        title="Delete Flow Scheme"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Delete <strong>"{deleteModal?.name}"</strong>?
          </p>
        }
        itemLabel={deleteModal?.name || ''}
        confirmLabel="Type the flow scheme name to confirm:"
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
