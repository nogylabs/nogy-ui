import { readablePath } from '../../../shared/routing/readable-path';
import { useState, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Clock, LayoutGrid, List, Presentation, Search, Star } from 'lucide-react';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import { formatRelativeTime, useWhiteboardList, type WhiteboardFilterTab } from '../hooks/useWhiteboardList';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

export default function MobileWhiteboardBrowser() {
  const { workspaceId } = useWorkspaceRouteIds();
  const navigate = useNavigate();
  const { boards, loading, error, caps, search, setSearch, activeTab, setActiveTab } = useWhiteboardList(workspaceId);
  const [view, setView] = useState<'list' | 'grid'>('list');

  if (caps.canViewWhiteboard === false) {
    return <p style={{ padding: 20, color: '#667085' }}>You do not have permission to view whiteboards in this workspace.</p>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', background: '#FFFFFF' }}>
      <div style={{ padding: '16px 16px 0' }}>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#101828' }}>Whiteboards</h1>
        <div style={{ marginTop: 12, minWidth: 0 }}>
          <SegmentedTabs<WhiteboardFilterTab>
            aria-label="Whiteboard filters"
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { value: 'all', label: 'All', icon: Presentation },
              { value: 'recent', label: 'Recent', icon: Clock },
              { value: 'starred', label: 'Starred', icon: Star },
            ]}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #D0D5DD', borderRadius: 8, padding: '0 10px', height: 40 }}>
            <Search size={16} color="#98A2B3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search whiteboards..."
              aria-label="Search whiteboards"
              style={{ flex: 1, border: 0, outline: 'none', fontSize: 14 }}
            />
          </div>
          <button type="button" aria-label="List" onClick={() => setView('list')} style={viewBtn(view === 'list')}><List size={16} /></button>
          <button type="button" aria-label="Grid" onClick={() => setView('grid')} style={viewBtn(view === 'grid')}><LayoutGrid size={16} /></button>
        </div>
      </div>
      <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
        {loading ? <p style={{ color: '#667085' }}>Loading whiteboards…</p> : null}
        {error ? <p style={{ color: '#B42318' }}>{error}</p> : null}
        {!loading && !error && boards.length === 0 ? <p style={{ color: '#667085' }}>No whiteboards yet</p> : null}
        {view === 'grid' ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {boards.map((board) => (
              <button key={board.id} type="button" onClick={() => navigate(readablePath(board.canonicalPath, `/workspaces/${workspaceId}/whiteboards/${board.id}`))} style={cardStyle}>
                <Presentation size={18} />
                <span style={titleStyle}>{board.title}</span>
                <span style={metaStyle}>{board.elementCount} elements · {formatRelativeTime(board.updatedAt)}</span>
              </button>
            ))}
          </div>
        ) : (
          boards.map((board) => (
            <button key={board.id} type="button" onClick={() => navigate(readablePath(board.canonicalPath, `/workspaces/${workspaceId}/whiteboards/${board.id}`))} style={rowStyle}>
              <Presentation size={18} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ ...titleStyle, display: 'block' }}>{board.title}</span>
                <span style={metaStyle}>{board.elementCount} elements · {formatRelativeTime(board.updatedAt)}</span>
              </span>
              <ChevronRight size={16} color="#98A2B3" />
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function viewBtn(active: boolean): CSSProperties {
  return {
    width: 40,
    height: 40,
    borderRadius: 8,
    border: '1px solid #EAECF0',
    background: active ? '#111827' : '#FFFFFF',
    color: active ? '#FFFFFF' : '#344054',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  };
}

const rowStyle: CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  padding: '12px 0',
  border: 0,
  borderBottom: '1px solid #EAECF0',
  background: 'transparent',
  textAlign: 'left',
  cursor: 'pointer',
};

const cardStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 6,
  minHeight: 110,
  padding: 12,
  borderRadius: 12,
  border: '1px solid #EAECF0',
  background: '#FFFFFF',
  textAlign: 'left',
  cursor: 'pointer',
};

const titleStyle: CSSProperties = {
  fontSize: 14,
  fontWeight: 600,
  color: '#101828',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  maxWidth: '100%',
};

const metaStyle: CSSProperties = { fontSize: 12, color: '#667085' };
