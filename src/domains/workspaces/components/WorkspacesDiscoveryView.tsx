import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderGit2, Link2, Plus, Search } from 'lucide-react';
import CreateWorkspaceModal from './CreateWorkspaceModal';
import LinkChildWorkspaceModal from './LinkChildWorkspaceModal';
import EditWorkspaceModal from './EditWorkspaceModal';
import { getCurrentUser } from '../../../shared/lib/auth';
import WorkspaceEntityCard from './WorkspaceEntityCard';
import { workspaceLandingPath } from '../lib/workspaceLandingPath';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { createFavorite, deleteFavorite, listFavorites } from '../../../shared/lib/favoritesApi';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import {
  fetchWorkspaceCreationPolicy,
  type WorkspaceCreationPolicy,
} from '../../../shared/lib/workspaceCreationPolicy';
import {
  WORKSPACE_TYPE_OPTIONS,
  type WorkspaceTypeSelectorValue,
} from '../../../shared/components/WorkspaceTypeSelector';

type DiscoveryTypeFilter = 'ALL' | string;

export type DiscoveryWorkspace = {
  canonicalPath?: string;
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
  _count?: {
    activities: number;
    memberships: number;
    boards?: number;
    wikiPages?: number;
    whiteboards?: number;
  };
};

export type WorkspacesDiscoveryViewProps = {
  title: string;
  description: string;
  /** Home discovery: All plus each workspace type that has an active workspace. */
  showTypeTabs?: boolean;
  /** Portfolio child panel: load GET /api/workspaces/:portfolioId/child-workspaces */
  portfolioParentId?: string;
  portfolioName?: string;
  showCreateButton?: boolean;
  /** NG-775-P5.a — show Create + Link for portfolio child management */
  showPortfolioChildActions?: boolean;
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyHint?: string;
};

export default function WorkspacesDiscoveryView({
  title,
  description,
  showTypeTabs = false,
  portfolioParentId,
  portfolioName,
  showCreateButton = false,
  showPortfolioChildActions = false,
  searchPlaceholder = 'Search workspaces...',
  emptyTitle = 'No workspaces found',
  emptyHint = 'Try adjusting your search query',
}: WorkspacesDiscoveryViewProps) {
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<DiscoveryWorkspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<DiscoveryTypeFilter>('ALL');
  const [favoriteIds, setFavoriteIds] = useState<Record<string, boolean>>({});
  const [editWorkspace, setEditWorkspace] = useState<Pick<DiscoveryWorkspace, 'id' | 'name' | 'slug' | 'type'> | null>(
    null,
  );
  const [deleteWorkspace, setDeleteWorkspace] = useState<DiscoveryWorkspace | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [creationPolicy, setCreationPolicy] = useState<WorkspaceCreationPolicy | null>(null);
  const [canManagePortfolioChildren, setCanManagePortfolioChildren] = useState(false);
  const [portfolioChildTypes, setPortfolioChildTypes] = useState<WorkspaceTypeSelectorValue[]>([]);

  const currentUser = getCurrentUser();
  const canManageWorkspace =
    currentUser?.globalRole === 'SYSTEM_ADMIN' || currentUser?.globalRole === 'ADMIN';
  const canCreateWorkspace =
    (showCreateButton && (creationPolicy?.canCreate ?? false)) ||
    (showPortfolioChildActions && canManagePortfolioChildren);

  const fetchWorkspaces = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const url = portfolioParentId
        ? `${base}/api/workspaces/${portfolioParentId}/child-workspaces`
        : `${base}/api/workspaces`;
      const response = await fetch(url, {
        credentials: 'include',
        headers,
      });
      const data = await response.json();
      setWorkspaces(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch workspaces:', error);
      setWorkspaces([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    void fetchWorkspaces();
    if (showCreateButton) {
      void fetchWorkspaceCreationPolicy().then(setCreationPolicy);
    }
  }, [portfolioParentId, showCreateButton]);

  useEffect(() => {
    if (!showPortfolioChildActions || !portfolioParentId) {
      setCanManagePortfolioChildren(false);
      setPortfolioChildTypes([]);
      return;
    }
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    fetch(`${base}/api/workspaces/${portfolioParentId}/linkable-child-candidates`, {
      credentials: 'include',
      headers,
    })
      .then(async (r) => {
        if (r.status === 403) {
          setCanManagePortfolioChildren(false);
          return;
        }
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          setCanManagePortfolioChildren(false);
          return;
        }
        setCanManagePortfolioChildren(Boolean(data?.canManage));
        const types = Array.isArray(data?.allowedChildTypes)
          ? (data.allowedChildTypes as WorkspaceTypeSelectorValue[])
          : (['DEVELOPMENT', 'CUSTOM', 'OPS', 'BIZ_DEV', 'MARKETING', 'SERVICE_DESK', 'DOCUMENTATION'] as WorkspaceTypeSelectorValue[]);
        setPortfolioChildTypes(types);
        setCreationPolicy({ canCreate: true, allowedTypes: types });
      })
      .catch(() => setCanManagePortfolioChildren(false));
  }, [showPortfolioChildActions, portfolioParentId]);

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

  const searchedWorkspaces = useMemo(() => {
    if (!searchQuery.trim()) return workspaces;
    const q = searchQuery.trim().toLowerCase();
    return workspaces.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.slug.toLowerCase().includes(q) ||
        (w.description || '').toLowerCase().includes(q),
    );
  }, [searchQuery, workspaces]);

  const typeTabItems = useMemo(() => {
    const presentTypes = new Set(workspaces.map((w) => w.type));
    const catalogueTabs = WORKSPACE_TYPE_OPTIONS.filter((option) => presentTypes.has(option.value)).map((option) => ({
      value: option.value,
      label: option.label,
      icon: option.icon,
      count: searchedWorkspaces.filter((w) => w.type === option.value).length,
    }));
    const extraTabs = [...presentTypes]
      .filter((type) => !WORKSPACE_TYPE_OPTIONS.some((option) => option.value === type))
      .sort()
      .map((type) => ({
        value: type,
        label: type === 'PROGRAM' ? 'Program' : type,
        icon: type === 'PROGRAM' ? FolderGit2 : undefined,
        count: searchedWorkspaces.filter((w) => w.type === type).length,
      }));
    return [
      { value: 'ALL', label: 'All', count: searchedWorkspaces.length },
      ...catalogueTabs,
      ...extraTabs,
    ];
  }, [searchedWorkspaces, workspaces]);

  useEffect(() => {
    if (!showTypeTabs || typeFilter === 'ALL') return;
    if (!typeTabItems.some((item) => item.value === typeFilter)) {
      setTypeFilter('ALL');
    }
  }, [showTypeTabs, typeFilter, typeTabItems]);

  const filtered = useMemo(() => {
    if (!showTypeTabs || typeFilter === 'ALL') return searchedWorkspaces;
    return searchedWorkspaces.filter((w) => w.type === typeFilter);
  }, [searchedWorkspaces, showTypeTabs, typeFilter]);

  if (loading) {
    return <div style={{ padding: 20 }}>Loading workspaces...</div>;
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {canCreateWorkspace ? (
        <CreateWorkspaceModal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          creationPolicy={
            showPortfolioChildActions && portfolioChildTypes.length
              ? { canCreate: true, allowedTypes: portfolioChildTypes }
              : creationPolicy
          }
          lockedParentId={showPortfolioChildActions ? portfolioParentId : undefined}
          lockedParentLabel={
            showPortfolioChildActions
              ? portfolioName || 'Current portfolio'
              : undefined
          }
          excludePortfolioType={showPortfolioChildActions}
          modalTitle={showPortfolioChildActions ? 'Create child workspace' : 'Create Workspace'}
          onCreated={() => {
            void fetchWorkspaces();
            setCreateModalOpen(false);
          }}
        />
      ) : null}
      {showPortfolioChildActions && portfolioParentId && canManagePortfolioChildren ? (
        <LinkChildWorkspaceModal
          isOpen={linkModalOpen}
          portfolioId={portfolioParentId}
          portfolioName={portfolioName}
          onClose={() => setLinkModalOpen(false)}
          onLinked={() => {
            void fetchWorkspaces();
            setLinkModalOpen(false);
          }}
        />
      ) : null}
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
      <div style={headerStyle}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>{title}</div>
          {canCreateWorkspace || (showPortfolioChildActions && canManagePortfolioChildren) ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {canCreateWorkspace ? (
                <button type="button" style={createBtnStyle} onClick={() => setCreateModalOpen(true)}>
                  <Plus size={16} />
                  {showPortfolioChildActions ? 'Create child workspace' : 'Create Workspace'}
                </button>
              ) : null}
              {showPortfolioChildActions && canManagePortfolioChildren ? (
                <button type="button" style={secondaryBtnStyle} onClick={() => setLinkModalOpen(true)}>
                  <Link2 size={16} />
                  Link existing workspace
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
          {description}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: 520, minWidth: 220 }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }}
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              style={searchInputStyle}
            />
          </div>

          {showTypeTabs ? (
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', minWidth: 0, maxWidth: '100%' }}>
              <SegmentedTabs<DiscoveryTypeFilter>
                aria-label="Workspace types"
                value={typeFilter}
                onChange={setTypeFilter}
                items={typeTabItems}
              />
            </div>
          ) : null}
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        {filtered.length === 0 ? (
          <div style={emptyWrapStyle}>
            <Search size={56} color="#98A2B3" />
            <div style={{ fontSize: 16, fontWeight: 700, color: '#111827', marginTop: 12 }}>{emptyTitle}</div>
            <div style={{ fontSize: 13, color: '#667085', marginTop: 4 }}>{emptyHint}</div>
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
                  onClick={() => navigate(workspaceLandingPath(ws.id, ws.type, ws.canonicalPath))}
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
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
  fontSize: 14,
  fontWeight: 500,
  border: 'none',
  cursor: 'pointer',
};

const secondaryBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '10px 16px',
  borderRadius: 8,
  background: '#fff',
  color: '#111827',
  fontSize: 14,
  fontWeight: 500,
  border: '1px solid #D0D5DD',
  cursor: 'pointer',
};

const headerStyle: React.CSSProperties = {
  padding: 20,
  borderBottom: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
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
  background: 'var(--ng-surface-panel, #fff)',
};
