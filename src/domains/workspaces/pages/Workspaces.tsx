import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderCode, FolderRoot, Plus, Search } from 'lucide-react';
import CreateWorkspaceModal from '../components/CreateWorkspaceModal';
import EditWorkspaceModal from '../components/EditWorkspaceModal';
import { getCurrentUser } from '../../../shared/lib/auth';
import WorkspaceEntityCard from '../components/WorkspaceEntityCard';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { createFavorite, deleteFavorite, listFavorites } from '../../../shared/lib/favoritesApi';
import ActionToggleButton from '../../../shared/components/ActionToggleButton';
import {
  fetchWorkspaceCreationPolicy,
  type WorkspaceCreationPolicy,
} from '../../../shared/lib/workspaceCreationPolicy';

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
  owner?: { id: string; fullName: string } | null;
  createdAt: string;
  updatedAt: string;
  visibility?: 'OPEN' | 'PRIVATE';
  lifecycleStatus?: 'ACTIVE' | 'ARCHIVED';
  _count?: { activities: number; memberships: number; boards?: number };
};

export default function Workspaces() {
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'PORTFOLIO' | 'DEVELOPMENT'>('ALL');
  const [favoriteIds, setFavoriteIds] = useState<Record<string, boolean>>({});
  const [editWorkspace, setEditWorkspace] = useState<Pick<Workspace, 'id' | 'name' | 'slug' | 'type'> | null>(null);
  const [deleteWorkspace, setDeleteWorkspace] = useState<Workspace | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creationPolicy, setCreationPolicy] = useState<WorkspaceCreationPolicy | null>(null);

  const currentUser = getCurrentUser();
  const canManageWorkspace =
    currentUser?.globalRole === 'SYSTEM_ADMIN' || currentUser?.globalRole === 'ADMIN';
  const canCreateWorkspace = creationPolicy?.canCreate ?? false;

  useEffect(() => {
    fetchWorkspaces();
    void fetchWorkspaceCreationPolicy().then(setCreationPolicy);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await listFavorites();
        const fav = res.items
          .filter((f) => f.targetType === 'WORKSPACE')
          .reduce((acc, f) => {
            acc[f.targetId] = true;
            return acc;
          }, {} as Record<string, boolean>);
        setFavoriteIds(fav);
      } catch (e) {
        console.warn('Failed to load favorites:', e);
      }
    })();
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

  const filtered = useMemo(() => {
    const typeFiltered =
      typeFilter === 'ALL' ? workspaces : workspaces.filter((w) => w.type === typeFilter);
    if (!searchQuery.trim()) return typeFiltered;
    const q = searchQuery.trim().toLowerCase();
    return typeFiltered.filter((w) => {
      return (
        w.name.toLowerCase().includes(q) ||
        w.slug.toLowerCase().includes(q) ||
        (w.description || '').toLowerCase().includes(q)
      );
    });
  }, [searchQuery, typeFilter, workspaces]);

  if (loading) {
    return <div style={{ padding: 20 }}>Loading workspaces...</div>;
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CreateWorkspaceModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        creationPolicy={creationPolicy}
        onCreated={() => {
          void fetchWorkspaces();
          setCreateModalOpen(false);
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
        title="Archive workspace?"
        requireTypedConfirm={false}
        message={
          <div>
            This workspace will become <strong>inactive</strong> and disappear from this list. Use Settings → Manage
            workspaces → Archived to restore or permanently delete (admins).
          </div>
        }
        itemLabel={deleteWorkspace?.name || ''}
        warningBullets={[
          `${deleteWorkspace?._count?.activities ?? 0} activities`,
          `${deleteWorkspace?._count?.memberships ?? 0} memberships`,
          ...(deleteWorkspace?.visibility === 'OPEN'
            ? ['Visibility is OPEN — implicit guests may have been able to browse this workspace before archive.']
            : []),
        ]}
        confirmButtonLabel={deleteLoading ? 'Archiving…' : 'Archive workspace'}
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
            const token = localStorage.getItem('token');
            const headers: HeadersInit = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = `Bearer ${token}`;
            const res = await fetch(`${base}/api/workspaces/${deleteWorkspace.id}`, {
              method: 'PATCH',
              credentials: 'include',
              headers,
              body: JSON.stringify({ lifecycleStatus: 'ARCHIVED' }),
            });
            if (!res.ok) {
              const data = await res.json().catch(() => ({}));
              console.error('Failed to archive workspace:', data);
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
            <button type="button" style={createBtnStyle} onClick={() => setCreateModalOpen(true)}>
              <Plus size={16} />
              Create Workspace
            </button>
          ) : null}
        </div>
        <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
          Lists and search only show workspaces you can discover: ones you belong to, own, and open workspaces (signed-in
          users). Private workspaces stay hidden until you are added as a member.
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

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ActionToggleButton text="All" selected={typeFilter === 'ALL'} onClick={() => setTypeFilter('ALL')} />
            <ActionToggleButton
              text="Portfolio"
              icon={FolderRoot}
              selected={typeFilter === 'PORTFOLIO'}
              onClick={() => setTypeFilter('PORTFOLIO')}
            />
            <ActionToggleButton
              text="Development"
              icon={FolderCode}
              selected={typeFilter === 'DEVELOPMENT'}
              onClick={() => setTypeFilter('DEVELOPMENT')}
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
                  onToggleFavorite={async () => {
                    const next = !isFav;
                    setFavoriteIds((prev) => ({ ...prev, [ws.id]: next }));
                    try {
                      if (next) await createFavorite({ targetType: 'WORKSPACE', targetId: ws.id });
                      else await deleteFavorite({ targetType: 'WORKSPACE', targetId: ws.id });
                    } catch (e) {
                      console.error('Failed to toggle favorite:', e);
                      setFavoriteIds((prev) => ({ ...prev, [ws.id]: isFav }));
                    }
                  }}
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

const headerStyle: React.CSSProperties = {
  padding: 20,
  borderBottom: '1px solid #EAECF0',
  background: '#fff',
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

