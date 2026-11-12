import { Search } from 'lucide-react';

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';
  color?: string;
  defaultDescription: string;
};

const STATUS_COLORS = {
  gray: { background: '#F3F4F6', text: '#374151', border: 'rgba(55, 65, 81, 0.4)' },
  blue: { background: '#DBEAFE', text: '#1D4ED8', border: 'rgba(29, 78, 216, 0.4)' },
  red: { background: '#FEE2E2', text: '#B91C1C', border: 'rgba(185, 28, 28, 0.4)' },
  purple: { background: '#F3E8FF', text: '#7E22CE', border: 'rgba(126, 34, 206, 0.4)' },
  green: { background: '#DCFCE7', text: '#15803D', border: 'rgba(21, 128, 61, 0.4)' },
};

export interface FlowPaletteProps {
  statuses: ActivityStatus[];
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export default function FlowPalette({
  statuses,
  searchQuery,
  onSearchChange,
}: FlowPaletteProps) {
  const filteredStatuses = statuses.filter(status => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      status.name.toLowerCase().includes(query) ||
      status.key.toLowerCase().includes(query)
    );
  });

  const getColorStyle = (colorKey: string) => {
    return STATUS_COLORS[colorKey as keyof typeof STATUS_COLORS] || STATUS_COLORS.gray;
  };

  return (
    <div style={paletteStyle}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #EAECF0' }}>
        <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Status Palette</h3>
        <div style={searchWrapStyle}>
          <Search size={16} style={{ color: '#667085' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search statuses..."
            style={searchInputStyle}
          />
        </div>
      </div>

      <div style={{ padding: '12px 8px', overflowY: 'auto', flex: 1 }}>
        {filteredStatuses.map((status) => {
          const colors = getColorStyle(status.color || 'gray');
          return (
            <div
              key={status.id}
              style={{
                ...statusPaletteItemStyle,
                background: colors.background,
                color: colors.text,
                border: `1px solid ${colors.border ?? 'rgba(0,0,0,0.1)'}`,
              }}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/reactflow', status.id);
                e.dataTransfer.effectAllowed = 'move';
              }}
            >
              <div style={{ fontWeight: 500 }}>{status.name}</div>
              <div style={{ fontSize: 11, opacity: 0.7 }}>{status.category}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const paletteStyle: React.CSSProperties = {
  width: 280,
  borderRight: '1px solid #EAECF0',
  background: '#FAFBFC',
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
};

const searchWrapStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
};

const searchInputStyle: React.CSSProperties = {
  border: 'none',
  outline: 'none',
  fontSize: 13,
  width: '100%',
  background: 'transparent',
};

const statusPaletteItemStyle: React.CSSProperties = {
  padding: '10px 12px',
  margin: '4px 8px',
  borderRadius: 6,
  cursor: 'grab',
  border: '1px solid rgba(0,0,0,0.1)',
  transition: 'all 0.15s',
};
