import { Filter, Kanban, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ActionToggleButton from '../../../shared/components/ActionToggleButton';
import BoardEntityCard, { type BoardEntityCardBoard } from '../shared/components/BoardEntityCard';

const SELECTED_WS_KEY = 'nogira.selectedWorkspaceId';

export default function HomeBoards() {
  const navigate = useNavigate();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [boards, setBoards] = useState<BoardEntityCardBoard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<'ALL' | 'KANBAN'>('ALL');

  useEffect(() => {
    const fromStorage = sessionStorage.getItem(SELECTED_WS_KEY);
    if (fromStorage) setWorkspaceId(fromStorage);
  }, []);

  useEffect(() => {
    const sync = () => setWorkspaceId(sessionStorage.getItem(SELECTED_WS_KEY));
    window.addEventListener('nogira-workspace-changed', sync);
    return () => window.removeEventListener('nogira-workspace-changed', sync);
  }, []);

  useEffect(() => {
    if (!workspaceId) {
      setBoards([]);
      setLoading(false);
      return;
    }
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
        const token = localStorage.getItem('token');
        const res = await fetch(`${base}/api/workspaces/${workspaceId}/boards`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`Failed to load boards (${res.status})`);
        const data = (await res.json()) as BoardEntityCardBoard[];
        setBoards(Array.isArray(data) ? data : []);
      } catch (e: any) {
        setError(e?.message || 'Failed to load boards');
        setBoards([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [workspaceId]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = boards;
    if (tab === 'KANBAN') list = list.filter((b) => b.type === 'KANBAN');
    if (!q) return list;
    return list.filter((b) => {
      const inName = b.name.toLowerCase().includes(q);
      const ws = b.workspace;
      const inWs =
        ws &&
        (`${ws.name} ${ws.slug}`.toLowerCase().includes(q) || ws.slug.toLowerCase().includes(q));
      return inName || inWs;
    });
  }, [boards, searchQuery, tab]);

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={headerStyle}>
        <div style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>Boards</div>
        <div style={{ fontSize: 13, color: '#667085', marginTop: 4 }}>
          Boards for the workspace selected in the sidebar — same cards as saved views / workspaces. Extra tabs ship with NG-084.
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14 }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: 520 }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }}
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search boards..."
              style={searchInputStyle}
            />
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ActionToggleButton text="All" icon={Filter} selected={tab === 'ALL'} onClick={() => setTab('ALL')} />
            <ActionToggleButton text="Kanban" icon={Kanban} selected={tab === 'KANBAN'} onClick={() => setTab('KANBAN')} />
          </div>
        </div>
      </div>
      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        {!workspaceId ? (
          <div style={emptyWrapStyle}>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>Pick a workspace</div>
            <div style={{ fontSize: 13, color: '#667085', marginTop: 8 }}>
              Select a workspace from the sidebar to list its boards here.
            </div>
          </div>
        ) : loading ? (
          <div style={{ padding: 20 }}>Loading boards…</div>
        ) : error ? (
          <div style={{ padding: 20, color: '#B42318', fontSize: 13 }}>{error}</div>
        ) : filtered.length === 0 ? (
          <div style={emptyWrapStyle}>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>No boards match</div>
            <div style={{ fontSize: 13, color: '#667085', marginTop: 8 }}>
              {tab === 'KANBAN' ? 'No Kanban boards in this workspace yet.' : 'Try another filter or create a board from the workspace menu.'}
            </div>
          </div>
        ) : (
          <div style={gridStyle}>
            {filtered.map((b) => (
              <BoardEntityCard
                key={b.id}
                board={b}
                onClick={() => navigate(`/workspaces/${workspaceId}/boards/${b.id}`)}
              />
            ))}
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
