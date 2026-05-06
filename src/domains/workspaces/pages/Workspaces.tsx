import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  FolderCode,
  FolderClock,
  FolderDot,
  FolderGit2,
  FolderRoot,
  MoreVertical,
  Plus,
  Search,
  Star,
  Users,
} from 'lucide-react';
import CreateWorkspaceModal from '../components/CreateWorkspaceModal';
import { getCurrentUser } from '../../../shared/lib/auth';

function formatDateYmd(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Helper function to get workspace type icon
const getWorkspaceIcon = (type: string, size = 20) => {
  switch (type) {
    case 'DEVELOPMENT':
      return <FolderCode size={size} />;
    case 'PROGRAM':
      return <FolderGit2 size={size} />;
    case 'PORTFOLIO':
      return <FolderRoot size={size} />;
    case 'CUSTOM':
      return <FolderDot size={size} />;
    case 'SERVICE_DESK':
      return <FolderClock size={size} />;
    default:
      return <FolderCode size={size} />;
  }
};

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

  const currentUser = getCurrentUser();
  const canCreateWorkspace =
    currentUser?.globalRole === 'SYSTEM_ADMIN' || currentUser?.globalRole === 'ADMIN';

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
                <div
                  key={ws.id}
                  style={cardStyle}
                  onClick={() => navigate(`/workspaces/${ws.id}/activities`)}
                  role="button"
                  tabIndex={0}
                >
                  <div style={{ padding: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <div style={iconTileStyle}>{getWorkspaceIcon(ws.type, 22)}</div>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 16,
                              fontWeight: 800,
                              color: '#111827',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {ws.name}
                          </div>
                          <div style={{ fontSize: 12, color: '#667085', marginTop: 2 }}>
                            Updated {formatDateYmd(ws.updatedAt)}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <button
                          type="button"
                          style={{ ...iconBtnStyle, color: isFav ? '#EAB308' : '#667085' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setFavoriteIds((prev) => ({ ...prev, [ws.id]: !prev[ws.id] }));
                          }}
                          aria-label="Favorite workspace (mock)"
                        >
                          <Star size={16} fill={isFav ? 'currentColor' : 'none'} />
                        </button>

                        <button
                          type="button"
                          style={{ ...iconBtnStyle, cursor: 'not-allowed', opacity: 0.6 }}
                          onClick={(e) => e.stopPropagation()}
                          aria-label="Workspace actions (disabled)"
                          disabled
                        >
                          <MoreVertical size={16} />
                        </button>
                      </div>
                    </div>

                    <div style={{ fontSize: 13, color: '#667085', marginTop: 10, minHeight: 38 }}>
                      {ws.description || <span style={{ color: '#98A2B3' }}>No description</span>}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 14,
                        marginTop: 12,
                        color: '#667085',
                        fontSize: 13,
                      }}
                    >
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Users size={16} />
                        <span>
                          {ws._count?.memberships ?? 0}{' '}
                          {ws._count?.memberships === 1 ? 'member' : 'members'}
                        </span>
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Activity size={16} />
                        <span>
                          {ws._count?.activities ?? 0}{' '}
                          {ws._count?.activities === 1 ? 'activity' : 'activities'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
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

const cardStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 12,
  background: '#fff',
  cursor: 'pointer',
};

const iconTileStyle: React.CSSProperties = {
  width: 48,
  height: 48,
  borderRadius: 12,
  background: '#F2F4F7',
  border: '1px solid #EAECF0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#344054',
  flexShrink: 0,
};

const iconBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
  border: '1px solid transparent',
  background: 'transparent',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const emptyWrapStyle: React.CSSProperties = {
  padding: 48,
  textAlign: 'center',
  color: '#667085',
  border: '1px dashed #D0D5DD',
  borderRadius: 12,
  background: '#fff',
};

