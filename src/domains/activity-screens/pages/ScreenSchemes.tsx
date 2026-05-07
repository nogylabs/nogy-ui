import { useEffect, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';

type ScreenScheme = {
  id: string;
  name: string;
  activityTypeScheme: { id: string; name: string };
  fieldScheme: { id: string; name: string };
  assignments: Array<{
    id: string;
    activityType: { id: string; key: string; name: string; icon: string; color: string };
    screen: { id: string; name: string; screenType: string };
  }>;
  updatedAt: string;
  _count?: {
    Workspace: number;
  };
};

export default function ScreenSchemes() {
  const navigate = useNavigate();
  const [schemes, setSchemes] = useState<ScreenScheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<ScreenScheme | null>(null);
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
      const response = await fetch(`${base}/api/workspace-settings/screen-schemes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setSchemes(data);
    } catch (error) {
      console.error('Failed to fetch schemes');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;

    try {
      setDeleteLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/screen-schemes/${deleteModal.id}`, {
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
      alert(error.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const renderIcon = (iconName: string, size = 10, color?: string) => {
    if (!iconName) return null;
    const IconComponent = (LucideIcons as any)[iconName];
    return IconComponent ? <IconComponent size={size} style={{ color: color || '#667085' }} /> : null;
  };

  if (loading) {
    return <div style={containerStyle}><div style={{ color: '#667085' }}>Loading...</div></div>;
  }

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 600, marginBottom: 8 }}>Activity Screen Schemes</h2>
          <p style={{ fontSize: 14, color: '#667085' }}>
            Map activity types to screens for different workspace configurations
          </p>
        </div>
        <button onClick={() => navigate('/settings/activity-screen-schemes/new')} style={createBtnStyle}>
          <Plus size={16} />
          Create Screen Scheme
        </button>
      </div>

      {schemes.length === 0 ? (
        <div style={emptyStyle}>
          <button onClick={() => navigate('/settings/activity-screen-schemes/new')} style={createBtnStyle}>
            <Plus size={16} />
            Create Screen Scheme
          </button>
        </div>
      ) : (
        <div style={tableContainerStyle}>
          <table style={tableStyle}>
            <thead>
              <tr style={theadRowStyle}>
                <th style={thStyle}>Name</th>
                <th style={thStyle}>Linked Schemes</th>
                <th style={thStyle}>Mappings</th>
                <th style={thStyle}>Workspaces</th>
                <th style={{ ...thStyle, width: 100, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {schemes.map((scheme) => (
                <tr key={scheme.id} style={tbodyRowStyle}>
                  <td style={tdStyle}><div style={{ fontWeight: 500 }}>{scheme.name}</div></td>
                  <td style={tdStyle}>
                    <div style={{ fontSize: 13, color: '#344054' }}>
                      <div style={{ marginBottom: 2 }}>
                        <span style={{ fontWeight: 500, color: '#667085' }}>Type</span>
                        <span style={{ color: '#667085', margin: '0 8px' }}>→</span>
                        <span>{scheme.activityTypeScheme.name}</span>
                      </div>
                      <div>
                        <span style={{ fontWeight: 500, color: '#667085' }}>Field</span>
                        <span style={{ color: '#667085', margin: '0 8px' }}>→</span>
                        <span>{scheme.fieldScheme.name}</span>
                      </div>
                    </div>
                  </td>
                  <td style={tdStyle}>
                    {scheme.assignments.map(a => (
                      <div key={a.id} style={{ fontSize: 12, marginBottom: 2 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {renderIcon(a.activityType.icon, 14, a.activityType.color)}
                          {a.activityType.name} → {a.screen.name}
                        </span>
                      </div>
                    ))}
                  </td>
                  <td style={tdStyle}>
                    <div style={{ fontSize: 14, color: '#344054', fontWeight: 500 }}>
                      {scheme._count?.Workspace || 0}
                    </div>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <ActionIconButton icon={Pencil} onClick={() => navigate(`/settings/activity-screen-schemes/${scheme.id}`)} title="Edit" />
                      <ActionIconButton
                        icon={Trash2}
                        onClick={() => {
                          setDeleteModal(scheme);
                          setDeleteWarningBullets([]);
                          const token = localStorage.getItem('token');
                          fetch(`${base}/api/workspace-settings/screen-schemes/${scheme.id}/usage`, {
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
        title="Delete Screen Scheme"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Delete <strong>"{deleteModal?.name}"</strong>?
          </p>
        }
        itemLabel={deleteModal?.name || ''}
        confirmLabel="Type the screen scheme name to confirm:"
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

const containerStyle: React.CSSProperties = { padding: '24px 32px' };
const headerStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 };
const createBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', background: '#111827', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const emptyStyle: React.CSSProperties = { padding: '48px 24px', textAlign: 'center', background: '#F9FAFB', borderRadius: 8, border: '1px dashed #EAECF0' };
const tableContainerStyle: React.CSSProperties = { background: '#fff', border: '1px solid #EAECF0', borderRadius: 8, overflow: 'hidden' };
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse' };
const theadRowStyle: React.CSSProperties = { background: '#F9FAFB', borderBottom: '1px solid #EAECF0' };
const thStyle: React.CSSProperties = { padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#667085', textTransform: 'uppercase', letterSpacing: '0.5px' };
const tbodyRowStyle: React.CSSProperties = { borderBottom: '1px solid #EAECF0' };
const tdStyle: React.CSSProperties = { padding: '16px', fontSize: 14, color: '#344054' };

