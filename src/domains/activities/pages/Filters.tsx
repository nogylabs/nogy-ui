import { Filter, Search, User, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SavedFilterEntityCard from '../components/SavedFilterEntityCard';
import SaveViewModal from '../components/SaveViewModal';
import {
  createSavedFilter,
  deleteSavedFilter,
  getSavedFilter,
  listSavedFilters,
  searchUrlWithSavedColumns,
  type SavedFilterListItem,
  type SavedFilterQueryV1,
} from '../../../shared/lib/savedFiltersApi';
import type { UserSelectorOption } from '../../../shared/components/UserSelector';
import { createFavorite, deleteFavorite, listFavorites } from '../../../shared/lib/favoritesApi';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

export default function Filters() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [scope, setScope] = useState<'ALL' | 'OWNED' | 'SHARED_WITH_ME'>('OWNED');
  const [owned, setOwned] = useState<SavedFilterListItem[]>([]);
  const [sharedWithMe, setSharedWithMe] = useState<SavedFilterListItem[]>([]);
  const [allUsers, setAllUsers] = useState<SavedFilterListItem[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Record<string, boolean>>({});
  const [users, setUsers] = useState<UserSelectorOption[]>([]);
  const [editing, setEditing] = useState<{
    id: string;
    queryJson: SavedFilterQueryV1;
    columnsJson?: unknown;
    existing: {
      id: string;
      name: string;
      description?: string | null;
      visibility: any;
      sharedWithUserIds?: string[];
    };
  } | null>(null);
  const [editLoading, setEditLoading] = useState(false);

  const refresh = async () => {
    const res = await listSavedFilters();
    setOwned(res.owned || []);
    setSharedWithMe(res.sharedWithMe || []);
    setAllUsers(res.allUsers || []);
  };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError(null);
        await refresh();
      } catch (e: any) {
        console.error('Failed to load saved filters:', e);
        setError(e?.message || 'Failed to load saved filters');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await listFavorites();
        const fav = res.items
          .filter((f) => f.targetType === 'SAVED_FILTER')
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

  useEffect(() => {
    (async () => {
      try {
        const baseApi = getRuntimeApiBase();
        const res = await fetch(`${baseApi}/api/search/options`);
        if (!res.ok) return;
        const data = (await res.json()) as { users?: UserSelectorOption[] };
        setUsers(Array.isArray(data.users) ? data.users : []);
      } catch {
        setUsers([]);
      }
    })();
  }, []);

  const sections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filterItems = (items: SavedFilterListItem[]) => {
      if (!q) return items;
      return items.filter((i) => {
        const hay = `${i.name} ${i.description || ''}`.toLowerCase();
        return hay.includes(q);
      });
    };

    const baseSections = [
      { key: 'OWNED', title: 'My saved views', items: filterItems(owned) },
      { key: 'SHARED_WITH_ME', title: 'Shared with me', items: filterItems(sharedWithMe) },
      { key: 'ALL_USERS', title: 'All users', items: filterItems(allUsers) },
    ];

    const scoped =
      scope === 'ALL'
        ? baseSections
        : baseSections.filter((s) => {
            if (scope === 'OWNED') return s.key === 'OWNED';
            if (scope === 'SHARED_WITH_ME') return s.key === 'SHARED_WITH_ME';
            return true;
          });
    return [
      ...scoped.map(({ title, items }) => ({ title, items })),
    ].filter((s) => s.items.length > 0);
  }, [allUsers, owned, scope, searchQuery, sharedWithMe]);

  if (loading) {
    return <div style={{ padding: 20 }}>Loading saved views...</div>;
  }

  if (error) {
    return (
      <div style={{ padding: 20 }}>
        <div style={{ fontSize: 16, fontWeight: 800, color: '#111827' }}>Saved views</div>
        <div style={{ marginTop: 10, color: '#B42318', fontSize: 13 }}>{error}</div>
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={headerStyle}>
        <div style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>Saved views</div>
        <div style={{ fontSize: 13, color: '#667085', marginTop: 4 }}>
          Save and share reusable Search configurations.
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
              placeholder="Search saved views..."
              style={searchInputStyle}
            />
          </div>

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', minWidth: 0 }}>
            <SegmentedTabs<'ALL' | 'OWNED' | 'SHARED_WITH_ME'>
              aria-label="Saved view scope"
              value={scope}
              onChange={setScope}
              items={[
                { value: 'ALL', label: 'All', icon: Filter, count: allUsers.length },
                { value: 'OWNED', label: 'My views', icon: User, count: owned.length },
                { value: 'SHARED_WITH_ME', label: 'Shared with me', icon: Users, count: sharedWithMe.length },
              ]}
            />
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        {sections.length === 0 ? (
          <div style={emptyWrapStyle}>
            <Search size={56} color="#98A2B3" />
            <div style={{ fontSize: 16, fontWeight: 700, color: '#111827', marginTop: 12 }}>
              {searchQuery.trim() ? 'No saved views found' : 'No saved views yet'}
            </div>
            <div style={{ fontSize: 13, color: '#667085', marginTop: 4 }}>
              {searchQuery.trim() ? 'Try adjusting your search query' : 'Go to Search and save a view to see it here.'}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {sections.map((section) => (
              <div key={section.title}>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', marginBottom: 10 }}>
                  {section.title}
                </div>
                <div style={gridStyle}>
                  {section.items.map((item) => (
                    <SavedFilterEntityCard
                      key={item.id}
                      item={item}
                      onClick={() => navigate(searchUrlWithSavedColumns(item.canonicalUrl, item.columnsJson))}
                      isFavorite={!!favoriteIds[item.id]}
                      onToggleFavorite={async () => {
                        const isFav = !!favoriteIds[item.id];
                        const next = !isFav;
                        setFavoriteIds((prev) => ({ ...prev, [item.id]: next }));
                        try {
                          if (next) await createFavorite({ targetType: 'SAVED_FILTER', targetId: item.id });
                          else await deleteFavorite({ targetType: 'SAVED_FILTER', targetId: item.id });
                        } catch (e) {
                          console.error('Failed to toggle favorite:', e);
                          setFavoriteIds((prev) => ({ ...prev, [item.id]: isFav }));
                        }
                      }}
                      onCopy={async () => {
                        try {
                          await createSavedFilter({
                            name: `${item.name} (copy)`,
                            description: item.description || null,
                            visibility: 'PRIVATE',
                            queryJson: item.queryJson,
                            columnsJson: item.columnsJson,
                            selectedFields: item.selectedFields,
                            sharedWithUserIds: [],
                          });
                          await refresh();
                        } catch (e) {
                          console.error(e);
                        }
                      }}
                      onDelete={
                        section.title === 'My saved views'
                          ? async () => {
                              try {
                                await deleteSavedFilter(item.id);
                                await refresh();
                              } catch (e) {
                                console.error(e);
                              }
                            }
                          : undefined
                      }
                      onEdit={
                        section.title === 'My saved views'
                          ? async () => {
                              try {
                                setEditLoading(true);
                                const full = await getSavedFilter(item.id);
                                setEditing({
                                  id: full.id,
                                  queryJson: full.queryJson,
                                  columnsJson: full.columnsJson,
                                  existing: {
                                    id: full.id,
                                    name: full.name,
                                    description: full.description,
                                    visibility: full.visibility,
                                    sharedWithUserIds: full.sharedWithUserIds,
                                  },
                                });
                              } catch (e) {
                                console.error(e);
                              } finally {
                                setEditLoading(false);
                              }
                            }
                          : undefined
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <SaveViewModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        onSaved={async () => {
          await refresh();
        }}
        users={users}
        queryJson={editing?.queryJson || { version: 1, q: '' }}
        columnsJson={editing?.columnsJson}
        existing={editing?.existing}
      />

      {editLoading ? (
        <div style={{ position: 'fixed', bottom: 16, left: 16, fontSize: 12, color: '#667085' }}>
          Loading…
        </div>
      ) : null}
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

