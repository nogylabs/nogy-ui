import { Filter, FolderCode, FolderRoot, Search, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import WorkspaceEntityCard from '../../workspaces/components/WorkspaceEntityCard';
import SavedFilterEntityCard from '../components/SavedFilterEntityCard';
import { deleteFavorite, listFavorites, type FavoriteListItem } from '../../../shared/lib/favoritesApi';
import ActionToggleButton from '../../../shared/components/ActionToggleButton';

export default function Favorites() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<FavoriteListItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'WORKSPACE' | 'SAVED_FILTER'>('ALL');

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
      if (typeFilter !== 'ALL' && i.cardType !== typeFilter) return false;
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
          Your starred workspaces and saved views.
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
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        {filteredItems.length === 0 ? (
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

