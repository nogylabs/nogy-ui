import { readablePath } from '../../../shared/routing/readable-path';
import { Filter, FolderCode, FolderRoot, Search, Star, PanelsTopLeft, Presentation } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import WorkspaceEntityCard from '../../workspaces/components/WorkspaceEntityCard';
import { workspaceLandingPath } from '../../workspaces/lib/workspaceLandingPath';
import SavedFilterEntityCard from '../components/SavedFilterEntityCard';
import { deleteFavorite, listFavorites, type FavoriteListItem } from '../../../shared/lib/favoritesApi';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import BoardEntityCard from '../../boards/shared/components/BoardEntityCard';
import WhiteboardEntityCard from '../../whiteboards/components/WhiteboardEntityCard';

type FavoriteTypeFilter = 'ALL' | 'WORKSPACE' | 'SAVED_FILTER' | 'BOARD' | 'WHITEBOARD';

function favoriteMatchesSearch(i: FavoriteListItem, q: string): boolean {
  if (!q) return true;
  if (i.cardType === 'WORKSPACE') {
    const w = i.card;
    return `${w.name} ${w.slug || ''} ${w.description || ''}`.toLowerCase().includes(q);
  }
  if (i.cardType === 'SAVED_FILTER') {
    const sf = i.card;
    return `${sf.name} ${sf.description || ''}`.toLowerCase().includes(q);
  }
  if (i.cardType === 'BOARD') {
    const b = i.card;
    return `${b.name} ${b.type} ${b.workspace?.name || ''} ${b.workspace?.slug || ''}`.toLowerCase().includes(q);
  }
  if (i.cardType === 'WHITEBOARD') {
    const wb = i.card;
    return `${wb.title} ${wb.description || ''} ${wb.workspace?.name || ''} ${wb.workspace?.slug || ''}`.toLowerCase().includes(q);
  }
  return true;
}

export default function Favorites() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<FavoriteListItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<FavoriteTypeFilter>('ALL');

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
      } catch (e: unknown) {
        console.error('Failed to load favorites:', e);
        setError(e instanceof Error ? e.message : 'Failed to load favorites');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const searchedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((i) => favoriteMatchesSearch(i, q));
  }, [items, searchQuery]);

  const tabCounts = useMemo(
    () => ({
      ALL: searchedItems.length,
      WORKSPACE: searchedItems.filter((i) => i.cardType === 'WORKSPACE').length,
      SAVED_FILTER: searchedItems.filter((i) => i.cardType === 'SAVED_FILTER').length,
      BOARD: searchedItems.filter((i) => i.cardType === 'BOARD').length,
      WHITEBOARD: searchedItems.filter((i) => i.cardType === 'WHITEBOARD').length,
    }),
    [searchedItems],
  );

  const filteredItems = useMemo(() => {
    if (typeFilter === 'ALL') return searchedItems;
    return searchedItems.filter((i) => i.cardType === typeFilter);
  }, [searchedItems, typeFilter]);

  const workspaces = useMemo(
    () => filteredItems.filter((i) => i.cardType === 'WORKSPACE'),
    [filteredItems],
  );
  const savedViews = useMemo(
    () => filteredItems.filter((i) => i.cardType === 'SAVED_FILTER'),
    [filteredItems],
  );
  const boardFavorites = useMemo(
    () => filteredItems.filter((i) => i.cardType === 'BOARD'),
    [filteredItems],
  );
  const whiteboardFavorites = useMemo(
    () => filteredItems.filter((i) => i.cardType === 'WHITEBOARD'),
    [filteredItems],
  );

  const removeWhiteboardFavorite = useCallback(async (f: Extract<FavoriteListItem, { cardType: 'WHITEBOARD' }>) => {
    try {
      await deleteFavorite({ targetType: 'WHITEBOARD', targetId: f.targetId });
      setItems((prev) => prev.filter((x) => x.id !== f.id));
    } catch (e) {
      console.error('Failed to remove favorite:', e);
    }
  }, []);

  const renderWhiteboardCard = (f: Extract<FavoriteListItem, { cardType: 'WHITEBOARD' }>) => {
    const c = f.card;
    return (
      <WhiteboardEntityCard
        key={f.id}
        whiteboard={{
          id: c.id,
          title: c.title,
          updatedAt: c.updatedAt,
          elementCount: c.elementCount,
          workspaceId: c.workspaceId,
          workspace: c.workspace,
        }}
        isFavorited
        onToggleFavorite={() => void removeWhiteboardFavorite(f)}
        onClick={() => navigate(readablePath(c.canonicalPath, `/workspaces/${c.workspaceId}/whiteboards/${c.id}`))}
      />
    );
  };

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
          Your starred workspaces, saved views, boards, and whiteboards. Use the star on workspace whiteboards, Home → Boards, or workspace cards to add items here.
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

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', minWidth: 0 }}>
            <SegmentedTabs<FavoriteTypeFilter>
              aria-label="Favorite types"
              value={typeFilter}
              onChange={setTypeFilter}
              items={[
                { value: 'ALL', label: 'All', icon: Filter, count: tabCounts.ALL },
                { value: 'WORKSPACE', label: 'Workspaces', icon: FolderCode, count: tabCounts.WORKSPACE },
                { value: 'SAVED_FILTER', label: 'Saved views', icon: FolderRoot, count: tabCounts.SAVED_FILTER },
                { value: 'BOARD', label: 'Boards', icon: PanelsTopLeft, count: tabCounts.BOARD },
                { value: 'WHITEBOARD', label: 'Whiteboards', icon: Presentation, count: tabCounts.WHITEBOARD },
              ]}
            />
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        {typeFilter === 'WHITEBOARD' ? (
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', marginBottom: 10 }}>Whiteboards</div>
            {whiteboardFavorites.length === 0 ? (
              <div style={emptyWrapStyle}>
                <Star size={40} color="#98A2B3" />
                <div style={{ fontSize: 15, fontWeight: 600, color: '#111827', marginTop: 12 }}>No favorite whiteboards</div>
                <div style={{ fontSize: 13, color: '#667085', marginTop: 6 }}>Star a whiteboard from a workspace Whiteboards list.</div>
              </div>
            ) : (
              <div style={gridStyle}>
                {whiteboardFavorites.map((f) => renderWhiteboardCard(f))}
              </div>
            )}
          </div>
        ) : typeFilter === 'BOARD' ? (
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', marginBottom: 10 }}>Boards</div>
            {boardFavorites.length === 0 ? (
              <div style={emptyWrapStyle}>
                <Star size={40} color="#98A2B3" />
                <div style={{ fontSize: 15, fontWeight: 600, color: '#111827', marginTop: 12 }}>No favorite boards</div>
                <div style={{ fontSize: 13, color: '#667085', marginTop: 6 }}>Star a board from Home → Boards.</div>
              </div>
            ) : (
              <div style={gridStyle}>
                {boardFavorites.map((f) => {
                  const c = f.card;
                  return (
                    <BoardEntityCard
                      key={f.id}
                      board={{
                        id: c.id,
                        name: c.name,
                        type: c.type,
                        updatedAt: c.updatedAt,
                        workspaceId: c.workspaceId,
                        workspace: c.workspace,
                        activityCount: 0,
                      }}
                      isFavorited
                      onToggleFavorite={async () => {
                        try {
                          await deleteFavorite({ targetType: 'BOARD', targetId: f.targetId });
                          setItems((prev) => prev.filter((x) => x.id !== f.id));
                        } catch (e) {
                          console.error('Failed to remove favorite:', e);
                        }
                      }}
                      onClick={() => navigate(readablePath(c.canonicalPath, `/workspaces/${c.workspaceId}/boards/${c.id}`))}
                    />
                  );
                })}
              </div>
            )}
          </div>
        ) : filteredItems.length === 0 ? (
          <div style={emptyWrapStyle}>
            <Star size={56} color="#98A2B3" />
            <div style={{ fontSize: 16, fontWeight: 700, color: '#111827', marginTop: 12 }}>
              {searchQuery.trim() || typeFilter !== 'ALL' ? 'No favorites found' : 'No favorites yet'}
            </div>
            <div style={{ fontSize: 13, color: '#667085', marginTop: 4 }}>
              {searchQuery.trim() || typeFilter !== 'ALL'
                ? 'Try adjusting your search query or filters'
                : 'Star workspaces, saved views, boards, or whiteboards to pin them here.'}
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
                      onClick={() => navigate(workspaceLandingPath(f.targetId, f.card.type, f.card.canonicalPath))}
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

            {typeFilter === 'ALL' && whiteboardFavorites.length > 0 ? (
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', marginBottom: 10 }}>Whiteboards</div>
                <div style={gridStyle}>
                  {whiteboardFavorites.map((f) => renderWhiteboardCard(f))}
                </div>
              </div>
            ) : null}

            {typeFilter === 'ALL' && boardFavorites.length > 0 ? (
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', marginBottom: 10 }}>Boards</div>
                <div style={gridStyle}>
                  {boardFavorites.map((f) => {
                    const c = f.card;
                    return (
                      <BoardEntityCard
                        key={f.id}
                        board={{
                          id: c.id,
                          name: c.name,
                          type: c.type,
                          updatedAt: c.updatedAt,
                          workspaceId: c.workspaceId,
                          workspace: c.workspace,
                          activityCount: 0,
                        }}
                        isFavorited
                        onToggleFavorite={async () => {
                          try {
                            await deleteFavorite({ targetType: 'BOARD', targetId: f.targetId });
                            setItems((prev) => prev.filter((x) => x.id !== f.id));
                          } catch (e) {
                            console.error('Failed to remove favorite:', e);
                          }
                        }}
                        onClick={() => navigate(readablePath(c.canonicalPath, `/workspaces/${c.workspaceId}/boards/${c.id}`))}
                      />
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
