import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import CreateWorkspaceModal from '../components/CreateWorkspaceModal';
import EditWorkspaceModal from '../components/EditWorkspaceModal';
import { getCurrentUser } from '../../../shared/lib/auth';
import WorkspaceEntityCard from '../components/WorkspaceEntityCard';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';

type Workspace = {
  id: string;
  name: string;
  slug: string;
  type: string;
  path: string;
  description?: string | null;
  parentId?: string;
  parent?: { id: string; name: string };
  children?: Array<{ id: string; name: string }>;
  administrator?: { id: string; fullName: string };
  createdAt: string;
  updatedAt: string;
  _count?: { activities: number; memberships: number };
};

export default function Workspaces() {
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<Record<string, boolean>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [editWorkspace, setEditWorkspace] = useState<Pick<Workspace, 'id' | 'name' | 'slug' | 'type'> | null>(null);
  const [deleteWorkspace, setDeleteWorkspace] = useState<Workspace | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const currentUser = getCurrentUser();
  const canCreateWorkspace =
    currentUser?.globalRole === 'SYSTEM_ADMIN' || currentUser?.globalRole === 'ADMIN';
  const canManageWorkspace = canCreateWorkspace;

  useEffect(() => {
    fetchWorkspaces();
  }, []);

  const fetchWorkspaces = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/workspaces`, {
        credentials: 'include',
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

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return workspaces;
    const q = searchQuery.trim().toLowerCase();
    return workspaces.filter((w) => {
      return (
        w.name.toLowerCase().includes(q) ||
        w.slug.toLowerCase().includes(q) ||
        (w.description || '').toLowerCase().includes(q)
      );
    });
  }, [searchQuery, workspaces]);

  if (loading) {
    return <div style={{ padding: 20 }}>Loading workspaces...</div>;
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CreateWorkspaceModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          void fetchWorkspaces();
        }}
      />
      <EditWorkspaceModal
        isOpen={Boolean(editWorkspace)}
        workspace={editWorkspace}
        onClose={() => setEditWorkspace(null)}
        onUpdated={() => void fetchWorkspaces()}
      />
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
            const res = await fetch(`${base}/api/workspaces/${deleteWorkspace.id}`, {
              method: 'DELETE',
              credentials: 'include',
            });
            if (!res.ok) {
              const data = await res.json().catch(() => ({}));
              console.error('Failed to delete workspace:', data);
              return;
            }
            setDeleteWorkspace(null);
            await fetchWorkspaces();
          } finally {
            setDeleteLoading(false);
          }
        }}
      />
      {/* Header */}
      <div style={headerStyle}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>Workspaces</div>
          {canCreateWorkspace ? (
            <button type="button" style={primaryBtnStyle} onClick={() => setCreateOpen(true)}>
              <Plus size={16} />
              Create Workspace
            </button>
          ) : null}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: 520 }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }}
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search workspaces..."
              style={searchInputStyle}
            />
          </div>
        </div>
      </div>

      {/* Grid */}
      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        {filtered.length === 0 ? (
          <div style={emptyWrapStyle}>
            <Search size={56} color="#98A2B3" />
            <div style={{ fontSize: 16, fontWeight: 700, color: '#111827', marginTop: 12 }}>No workspaces found</div>
            <div style={{ fontSize: 13, color: '#667085', marginTop: 4 }}>Try adjusting your search query</div>
          </div>
        ) : (
          <div style={gridStyle}>
            {filtered.map((ws) => {
              const isFav = !!favoriteIds[ws.id];
              return (
                <WorkspaceEntityCard
                  key={ws.id}
                  workspace={ws}
                  isFavorite={isFav}
                  onToggleFavorite={() => setFavoriteIds((prev) => ({ ...prev, [ws.id]: !prev[ws.id] }))}
                  canManage={canManageWorkspace}
                  onEdit={
                    canManageWorkspace
                      ? () => setEditWorkspace({ id: ws.id, name: ws.name, slug: ws.slug, type: ws.type })
                      : undefined
                  }
                  onDelete={canManageWorkspace ? () => setDeleteWorkspace(ws) : undefined}
                  onClick={() => navigate(`/workspaces/${ws.id}/activities`)}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const headerStyle: React.CSSProperties = {
  padding: 20,
  borderBottom: '1px solid #EAECF0',
  background: '#fff',
};

const primaryBtnStyle: React.CSSProperties = {
  background: '#111827',
  border: '1px solid #111827',
  color: '#fff',
  borderRadius: 10,
  padding: '10px 12px',
  fontWeight: 800,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  fontSize: 13,
};

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '10px 12px 10px 36px',
  fontSize: 13,
  outline: 'none',
};

const gridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: 14,
};

const emptyWrapStyle: React.CSSProperties = {
  padding: 48,
  textAlign: 'center',
  color: '#667085',
  border: '1px dashed #D0D5DD',
  borderRadius: 12,
  background: '#fff',
};

