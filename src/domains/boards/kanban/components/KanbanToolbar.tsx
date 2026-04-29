import { ArrowLeft, Settings, Share2, ChevronDown, ArrowUpDown } from 'lucide-react';
import { SortOption, SORT_LABELS } from '../lib/kanban-dnd';

export interface KanbanToolbarProps {
  boardName: string;
  sortBy: SortOption;
  showSortMenu: boolean;
  onBack: () => void;
  onSortChange: (sort: SortOption) => void;
  onToggleSortMenu: () => void;
  onCloseSortMenu: () => void;
  onSettings: () => void;
  onShare: () => void;
}

export default function KanbanToolbar({
  boardName,
  sortBy,
  showSortMenu,
  onBack,
  onSortChange,
  onToggleSortMenu,
  onCloseSortMenu,
  onSettings,
  onShare,
}: KanbanToolbarProps) {
  return (
    <div style={{ background: '#fff', borderBottom: '1px solid #EAECF0', padding: '16px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button
            onClick={onBack}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              color: '#667085',
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#111827' }}>
            {boardName}
          </h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ position: 'relative' }}>
            <button
              onClick={onToggleSortMenu}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                background: '#fff',
                border: '1px solid #EAECF0',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#344054',
              }}
            >
              <ArrowUpDown size={16} />
              Sort: {SORT_LABELS[sortBy]}
              <ChevronDown size={16} />
            </button>
            {showSortMenu && (
              <>
                <div
                  style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 }}
                  onClick={onCloseSortMenu}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    marginTop: '8px',
                    background: '#fff',
                    border: '1px solid #EAECF0',
                    borderRadius: '6px',
                    boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                    zIndex: 1001,
                    minWidth: '160px',
                  }}
                >
                  {Object.entries(SORT_LABELS).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => onSortChange(key as SortOption)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        background: sortBy === key ? '#F3F4F6' : 'transparent',
                        border: 'none',
                        textAlign: 'left',
                        cursor: 'pointer',
                        fontSize: '14px',
                        color: '#344054',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <button
            onClick={onSettings}
            style={{ padding: '8px', background: 'none', border: 'none', cursor: 'pointer', color: '#667085' }}
          >
            <Settings size={20} />
          </button>
          <button
            onClick={onShare}
            style={{ padding: '8px', background: 'none', border: 'none', cursor: 'pointer', color: '#667085' }}
          >
            <Share2 size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
