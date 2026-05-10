import { useEffect, useState } from 'react';
import { Settings, Trash2, Plus, FolderCode, FolderGit2, FolderRoot, FolderDot, FolderClock } from 'lucide-react';
import CreateWorkspaceModal from '../components/CreateWorkspaceModal';
import EditWorkspaceModal from '../components/EditWorkspaceModal';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';

// Helper function to get workspace type icon
const getWorkspaceIcon = (type: string) => {
  switch (type) {
    case 'DEVELOPMENT':
      return <FolderCode size={16} />;
    case 'PROGRAM':
      return <FolderGit2 size={16} />;
    case 'PORTFOLIO':
      return <FolderRoot size={16} />;
    case 'CUSTOM':
      return <FolderDot size={16} />;
    case 'SERVICE_DESK':
      return <FolderClock size={16} />;
    default:
      return <FolderCode size={16} />;
  }
};

type Workspace = {
  id: string;
  name: string;
  slug: string;
  type: string;
  path: string;
  createdAt: string;
  _count?: { activities: number };
};

export default function ManageWorkspaces() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editWorkspace, setEditWorkspace] = useState<Workspace | null>(null);
  const [deleteWorkspace, setDeleteWorkspace] = useState<Workspace | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    fetchWorkspaces();
  }, []);

  const fetchWorkspaces = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const response = await fetch(`${base}/api/workspaces`, {
        credentials: 'include',
        headers,
      });
      const data = await response.json();
      setWorkspaces(data || []);
    } catch (error) {
      console.error('Failed to fetch workspaces:', error);
      setWorkspaces([]);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (workspace: Workspace) => {
    setEditWorkspace(workspace);
  };

  const handleDeleteClick = (workspace: Workspace) => {
    setDeleteWorkspace(workspace);
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading workspaces...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600 }}>Manage Workspaces</h2>
        <button style={createBtnStyle} onClick={() => setCreateModalOpen(true)}>
          <Plus size={16} />
          Create Workspace
        </button>
      </div>

      {workspaces.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          No workspaces found. Create your first workspace.
        </div>
      ) : (
        <div style={tableContainerStyle}>
          <table style={tableStyle}>
            <thead>
              <tr style={headerRowStyle}>
                <th style={{ ...headerCellStyle, width: 40 }}>Type</th>
                <th style={headerCellStyle}>Name</th>
                <th style={headerCellStyle}>Key</th>
                <th style={headerCellStyle}>Path</th>
                <th style={headerCellStyle}>Created</th>
                <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {workspaces.map((workspace) => (
                <tr key={workspace.id} style={rowStyle}>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>{getWorkspaceIcon(workspace.type)}</td>
                  <td style={cellStyle}>{workspace.name}</td>
                  <td style={cellStyle}>
                    <span style={keyBadgeStyle}>{workspace.slug}</span>
                  </td>
                  <td style={cellStyle}>
                    <code style={{ fontSize: 12, color: '#667085' }}>{workspace.path}</code>
                  </td>
                  <td style={cellStyle}>{new Date(workspace.createdAt).toLocaleDateString()}</td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <ActionIconButton icon={Settings} onClick={() => handleEdit(workspace)} title="Edit workspace" />
                      <ActionIconButton icon={Trash2} onClick={() => handleDeleteClick(workspace)} title="Delete workspace" color="#F04438" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Workspace Modal */}
      <CreateWorkspaceModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={() => {
          fetchWorkspaces();
          setCreateModalOpen(false);
        }}
      />

      {/* Edit Workspace Modal */}
      <EditWorkspaceModal
        isOpen={!!editWorkspace}
        onClose={() => setEditWorkspace(null)}
        onUpdated={() => {
          fetchWorkspaces();
          setEditWorkspace(null);
        }}
        workspace={editWorkspace}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteWorkspace)}
        title="Delete workspace"
        message={
          <div>
            This action is permanent. Deleting a workspace will remove its data and cannot be undone.
          </div>
        }
        itemLabel={deleteWorkspace?.name || ''}
        warningBullets={[
          `This workspace contains ${deleteWorkspace?._count?.activities ?? 0} activities (tickets).`,
          'Workspaces with child workspaces cannot be deleted.',
        ]}
        confirmButtonLabel={deleteLoading ? 'Deleting…' : 'Delete'}
        loading={deleteLoading}
        onCancel={() => {
          if (deleteLoading) return;
          setDeleteWorkspace(null);
        }}
        onConfirm={async () => {
          if (!deleteWorkspace) return;
          try {
            setDeleteLoading(true);
            const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
            const response = await fetch(`${base}/api/workspaces/${deleteWorkspace.id}`, {
              method: 'DELETE',
              credentials: 'include',
            });
            if (!response.ok) {
              const data = await response.json().catch(() => ({}));
              console.error('Failed to delete workspace:', data);
              return;
            }
            setDeleteWorkspace(null);
            await fetchWorkspaces();
          } catch (err) {
            console.error('Delete workspace error:', err);
          } finally {
            setDeleteLoading(false);
          }
        }}
      />
    </div>
  );
}

const createBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '10px 16px',
  borderRadius: 8,
  background: '#111827',
  color: '#fff',
  fontSize: 14,
  fontWeight: 500,
  border: 'none',
  cursor: 'pointer',
};

const tableContainerStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 12,
  overflow: 'hidden',
  background: '#fff',
};

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
};

const headerRowStyle: React.CSSProperties = {
  background: '#F9FAFB',
  borderBottom: '1px solid #EAECF0',
};

const headerCellStyle: React.CSSProperties = {
  padding: '12px 16px',
  textAlign: 'left',
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};

const rowStyle: React.CSSProperties = {
  borderBottom: '1px solid #EAECF0',
  transition: 'background 0.15s',
};

const cellStyle: React.CSSProperties = {
  padding: '12px 16px',
  fontSize: 14,
  color: '#344054',
};

const keyBadgeStyle: React.CSSProperties = {
  padding: '4px 8px',
  background: '#F2F4F7',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 600,
  color: '#344054',
  fontFamily: 'monospace',
};


// (delete modal styles removed; this page now reuses ConfirmDeleteModal)
