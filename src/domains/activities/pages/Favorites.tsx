import { Filter, FolderCode, FolderRoot, Search, Star, PanelsTopLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import WorkspaceEntityCard from '../../workspaces/components/WorkspaceEntityCard';
import SavedFilterEntityCard from '../components/SavedFilterEntityCard';
import { deleteFavorite, listFavorites, type FavoriteListItem } from '../../../shared/lib/favoritesApi';
import ActionToggleButton from '../../../shared/components/ActionToggleButton';
import { getBoardIconComponent } from '../../boards/shared/boardTypeCatalog';

/** UI preview only — live BOARD favorites in NG-084 (plan NG-085 Q3.3). */
const MOCK_BOARD_FAVORITES = [
  { id: 'ng085-mock-board-1', name: 'Example Kanban', type: 'KANBAN' as const },
  { id: 'ng085-mock-board-2', name: 'Example MOBA', type: 'MOBA' as const },
];

export default function Favorites() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<FavoriteListItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'WORKSPACE' | 'SAVED_FILTER' | 'BOARD'>('ALL');
  const [mockBoardStars, setMockBoardStars] = useState<Record<string, boolean>>(() =>
    MOCK_BOARD_FAVORITES.reduce((acc, b) => ({ ...acc, [b.id]: true }), {} as Record<string, boolean>),
  );

  const refresh = async () => {
    const res = await listFavorites();
    setItems(res.items || []);
  };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError(null);
        await refresh();
      } catch (e: any) {
        console.error('Failed to load favorites:', e);
        setError(e?.message || 'Failed to load favorites');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((i) => {
      if (typeFilter !== 'ALL' && typeFilter !== 'BOARD' && i.cardType !== typeFilter) return false;
      if (typeFilter === 'BOARD') return false;
      if (!q) return true;
      if (i.cardType === 'WORKSPACE') {
        const w = i.card;
        const hay = `${w.name} ${w.slug || ''} ${w.description || ''}`.toLowerCase();
        return hay.includes(q);
      }
      const sf = i.card;
      const hay = `${sf.name} ${sf.description || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, searchQuery, typeFilter]);

  const mockBoardsFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return MOCK_BOARD_FAVORITES;
    return MOCK_BOARD_FAVORITES.filter((b) => `${b.name} ${b.type}`.toLowerCase().includes(q));
  }, [searchQuery]);

  const workspaces = useMemo(
    () => filteredItems.filter((i) => i.cardType === 'WORKSPACE'),
    [filteredItems],
  );
  const savedViews = useMemo(
    () => filteredItems.filter((i) => i.cardType === 'SAVED_FILTER'),
    [filteredItems],
  );

  if (loading) {
    return <div style={{ padding: 20 }}>Loading favorites...</div>;
  }

  if (error) {
    return (
      <div style={{ padding: 20 }}>
        <div style={{ fontSize: 16, fontWeight: 800, color: '#111827' }}>Favorites</div>
        <div style={{ marginTop: 10, color: '#B42318', fontSize: 13 }}>{error}</div>
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={headerStyle}>
        <div style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>Favorites</div>
        <div style={{ fontSize: 13, color: '#667085', marginTop: 4 }}>
          Your starred workspaces and saved views. Board favorites below are a layout preview until NG-084 (mock only).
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
              placeholder="Search favorites..."
              style={searchInputStyle}
            />
          </div>

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ActionToggleButton text="All" icon={Filter} selected={typeFilter === 'ALL'} onClick={() => setTypeFilter('ALL')} />
            <ActionToggleButton
              text="Workspaces"
              icon={FolderCode}
              selected={typeFilter === 'WORKSPACE'}
              onClick={() => setTypeFilter('WORKSPACE')}
            />
            <ActionToggleButton
              text="Saved views"
              icon={FolderRoot}
              selected={typeFilter === 'SAVED_FILTER'}
              onClick={() => setTypeFilter('SAVED_FILTER')}
            />
            <ActionToggleButton
              text="Boards"
              icon={PanelsTopLeft}
              selected={typeFilter === 'BOARD'}
              onClick={() => setTypeFilter('BOARD')}
            />
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        {typeFilter === 'BOARD' ? (
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', marginBottom: 10 }}>Boards (preview)</div>
            <div style={{ fontSize: 12, color: '#667085', marginBottom: 14 }}>
              Mock data for NG-085 — starred boards will use the real favorites API in NG-084.
            </div>
            <div style={gridStyle}>
              {mockBoardsFiltered.map((b) => {
                const Icon = getBoardIconComponent(b.type);
                const starred = !!mockBoardStars[b.id];
                return (
                  <div key={b.id} style={mockBoardCardStyle}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Icon size={24} style={{ color: '#667085' }} />
                      <button
                        type="button"
                        onClick={() => setMockBoardStars((prev) => ({ ...prev, [b.id]: !prev[b.id] }))}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                        aria-label={starred ? 'Unstar' : 'Star'}
                      >
                        <Star size={18} fill={starred ? '#F59E0B' : 'none'} color={starred ? '#F59E0B' : '#98A2B3'} />
                      </button>
                    </div>
                    <div style={{ fontWeight: 700, color: '#111827', marginTop: 10 }}>{b.name}</div>
                    <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>{b.type}</div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : filteredItems.length === 0 && !(typeFilter === 'ALL' && mockBoardsFiltered.length) ? (
          <div style={emptyWrapStyle}>
            <Star size={56} color="#98A2B3" />
            <div style={{ fontSize: 16, fontWeight: 700, color: '#111827', marginTop: 12 }}>
              {searchQuery.trim() || typeFilter !== 'ALL' ? 'No favorites found' : 'No favorites yet'}
            </div>
            <div style={{ fontSize: 13, color: '#667085', marginTop: 4 }}>
              {searchQuery.trim() || typeFilter !== 'ALL'
                ? 'Try adjusting your search query or filters'
                : 'Star workspaces or saved views to pin them here.'}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {workspaces.length ? (
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', marginBottom: 10 }}>
                  Workspaces
                </div>
                <div style={gridStyle}>
                  {workspaces.map((f) => (
                    <WorkspaceEntityCard
                      key={f.id}
                      workspace={f.card}
                      isFavorite
                      onToggleFavorite={async () => {
                        try {
                          await deleteFavorite({ targetType: 'WORKSPACE', targetId: f.targetId });
                          setItems((prev) => prev.filter((x) => x.id !== f.id));
                        } catch (e) {
                          console.error('Failed to remove favorite:', e);
                        }
                      }}
                      canManage={false}
                      onClick={() => navigate(`/workspaces/${f.targetId}/activities`)}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {savedViews.length ? (
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', marginBottom: 10 }}>
                  Saved views
                </div>
                <div style={gridStyle}>
                  {savedViews.map((f) => (
                    <SavedFilterEntityCard
                      key={f.id}
                      item={{
                        id: f.card.id,
                        ownerUserId: f.card.ownerUserId,
                        name: f.card.name,
                        description: f.card.description,
                        visibility: f.card.visibility as any,
                        canonicalUrl: f.card.canonicalUrl,
                        updatedAt: f.card.updatedAt || '',
                        queryJson: { version: 1 } as any,
                        columnsJson: null,
                        selectedFields: null,
                        resultCount: null,
                      }}
                      isFavorite
                      onToggleFavorite={async () => {
                        try {
                          await deleteFavorite({ targetType: 'SAVED_FILTER', targetId: f.targetId });
                          setItems((prev) => prev.filter((x) => x.id !== f.id));
                        } catch (e) {
                          console.error('Failed to remove favorite:', e);
                        }
                      }}
                      onClick={() => navigate(f.card.canonicalUrl)}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {typeFilter === 'ALL' && mockBoardsFiltered.length > 0 ? (
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', marginBottom: 10 }}>
                  Boards (preview)
                </div>
                <div style={{ fontSize: 12, color: '#667085', marginBottom: 14 }}>
                  Mock layout until NG-084 wires starred boards to the favorites API.
                </div>
                <div style={gridStyle}>
                  {mockBoardsFiltered.map((b) => {
                    const Icon = getBoardIconComponent(b.type);
                    const starred = !!mockBoardStars[b.id];
                    return (
                      <div key={b.id} style={mockBoardCardStyle}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <Icon size={24} style={{ color: '#667085' }} />
                          <button
                            type="button"
                            onClick={() => setMockBoardStars((prev) => ({ ...prev, [b.id]: !prev[b.id] }))}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                            aria-label={starred ? 'Unstar' : 'Star'}
                          >
                            <Star size={18} fill={starred ? '#F59E0B' : 'none'} color={starred ? '#F59E0B' : '#98A2B3'} />
                          </button>
                        </div>
                        <div style={{ fontWeight: 700, color: '#111827', marginTop: 10 }}>{b.name}</div>
                        <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>{b.type}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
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

const mockBoardCardStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 12,
  padding: 16,
  background: '#fff',
  boxShadow: '0 1px 2px rgba(16, 24, 40, 0.06)',
};

const emptyWrapStyle: React.CSSProperties = {
  padding: 48,
  textAlign: 'center',
  color: '#667085',
  border: '1px dashed #D0D5DD',
  borderRadius: 12,
  background: '#fff',
};

