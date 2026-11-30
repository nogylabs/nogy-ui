import { useMemo, useState, type ReactNode } from 'react';
import { Search, type LucideIcon } from 'lucide-react';
import SegmentedTabs from '../SegmentedTabs';
import EntityCard, { type EntityCardStat } from '../entity-card/EntityCard';

export type SettingsDiscoveryTab<T extends string = string> = {
  value: T;
  label: string;
  icon?: LucideIcon;
};

export type SettingsDiscoveryTile = {
  id: string;
  name: string;
  description?: string;
  path: string;
  icon: ReactNode;
  tabGroup: string;
  stats?: EntityCardStat[];
  searchText?: string;
};

type Props<T extends string> = {
  title: string;
  description: string;
  tiles: SettingsDiscoveryTile[];
  tabs: Array<SettingsDiscoveryTab<T> | { value: 'ALL'; label: string; icon?: LucideIcon }>;
  defaultTab?: T | 'ALL';
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyHint?: string;
  onOpen: (path: string) => void;
  loading?: boolean;
};

export default function SettingsDiscoveryView<T extends string>({
  title,
  description,
  tiles,
  tabs,
  defaultTab = 'ALL',
  searchPlaceholder = 'Search settings…',
  emptyTitle = 'No settings found',
  emptyHint = 'Try adjusting your search',
  onOpen,
  loading = false,
}: Props<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<T | 'ALL'>(defaultTab);

  const searched = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tiles;
    return tiles.filter((t) => {
      const blob = `${t.name} ${t.description || ''} ${t.searchText || ''}`.toLowerCase();
      return blob.includes(q);
    });
  }, [tiles, searchQuery]);

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: searched.length };
    for (const t of searched) {
      counts[t.tabGroup] = (counts[t.tabGroup] || 0) + 1;
    }
    return counts;
  }, [searched]);

  const filtered = useMemo(() => {
    if (tab === 'ALL') return searched;
    return searched.filter((t) => t.tabGroup === tab);
  }, [searched, tab]);

  if (loading) {
    return <div style={{ padding: 20 }}>Loading settings…</div>;
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={headerStyle}>
        <div style={{ fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 14 }}>{title}</div>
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
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', minWidth: 0 }}>
            <SegmentedTabs<T | 'ALL'>
              aria-label="Settings groups"
              value={tab}
              onChange={setTab}
              items={tabs.map((t) => ({
                value: t.value,
                label: t.label,
                icon: t.icon,
                count: tabCounts[t.value] ?? 0,
              }))}
            />
          </div>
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
            {filtered.map((tile) => (
              <EntityCard
                key={tile.id}
                icon={tile.icon}
                title={tile.name}
                description={tile.description}
                stats={tile.stats}
                onClick={() => onOpen(tile.path)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const headerStyle: React.CSSProperties = {
  padding: '20px 20px 12px',
  borderBottom: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
};

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px 10px 36px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
  background: '#fff',
};

const gridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
  gap: 16,
};

const emptyWrapStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '64px 20px',
  textAlign: 'center',
};
