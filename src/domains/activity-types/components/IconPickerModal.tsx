import { useState } from 'react';
import { X, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import * as LucideIcons from 'lucide-react';

const CURATED_ICONS = [
  'Circle', 'Square', 'CheckSquare', 'ListTodo', 'FileText', 'Bookmark',
  'Bug', 'Wrench', 'Package', 'Settings', 'Database', 'Server',
  'Flag', 'AlertCircle', 'AlertTriangle', 'XCircle', 'CheckCircle', 'Info',
  'Clock', 'Hourglass', 'TrendingUp', 'Target', 'Zap', 'Activity',
  'User', 'Users', 'UserPlus', 'Shield', 'Lock', 'Unlock',
  'MessageSquare', 'Mail', 'Phone', 'Bell', 'BellRing', 'Inbox',
  'File', 'FileCheck', 'Folder', 'Archive', 'Layers', 'Copy',
  'GitBranch', 'GitMerge', 'Repeat', 'RotateCw', 'RefreshCw', 'ArrowRight',
  'Star', 'Heart', 'Sparkles', 'Award', 'Trophy', 'Bookmark'
];

type IconPickerModalProps = {
  selectedIcon: string;
  onSelect: (iconName: string) => void;
  onClose: () => void;
};

export default function IconPickerModal({ selectedIcon, onSelect, onClose }: IconPickerModalProps) {
  const [iconSearch, setIconSearch] = useState('');
  const [iconPage, setIconPage] = useState(0);

  const filteredIcons = CURATED_ICONS.filter(iconName =>
    iconName.toLowerCase().includes(iconSearch.toLowerCase())
  );
  const ICONS_PER_PAGE = 25;
  const totalPages = Math.ceil(filteredIcons.length / ICONS_PER_PAGE);
  const paginatedIcons = filteredIcons.slice(
    iconPage * ICONS_PER_PAGE,
    (iconPage + 1) * ICONS_PER_PAGE
  );

  return (
    <div style={iconPickerOverlayStyle} onClick={onClose}>
      <div style={iconPickerModalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h4 style={{ fontSize: 16, fontWeight: 600 }}>Select Icon</h4>
          <button type="button" onClick={onClose} style={closeBtnStyle}>
            <X size={18} />
          </button>
        </div>

        <input
          type="text"
          value={iconSearch}
          onChange={(e) => { setIconSearch(e.target.value); setIconPage(0); }}
          placeholder="Search icons..."
          style={{ ...inputStyle, marginBottom: 12 }}
          autoFocus
        />

        <div style={iconGridStyle}>
          {paginatedIcons.map((iconName) => {
            const IconComponent = (LucideIcons as any)[iconName];
            const isSelected = selectedIcon === iconName;
            return (
              <button
                key={iconName}
                type="button"
                onClick={() => onSelect(iconName)}
                style={{
                  ...iconCellStyle,
                  border: isSelected ? '2px solid #111827' : '1px solid #EAECF0',
                  background: isSelected ? '#F3F4F6' : '#fff',
                }}
                title={iconName}
              >
                {IconComponent && <IconComponent size={24} />}
              </button>
            );
          })}
        </div>

        {totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 12 }}>
            <button
              type="button"
              onClick={() => setIconPage(Math.max(0, iconPage - 1))}
              disabled={iconPage === 0}
              style={paginationBtnStyle}
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontSize: 13, color: '#667085' }}>
              Page {iconPage + 1} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setIconPage(Math.min(totalPages - 1, iconPage + 1))}
              disabled={iconPage >= totalPages - 1}
              style={paginationBtnStyle}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {filteredIcons.length === 0 && (
          <div style={{ textAlign: 'center', padding: 20, color: '#667085', fontSize: 13 }}>
            No icons found
          </div>
        )}
      </div>
    </div>
  );
}

const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085' };
const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, outline: 'none' };
const iconPickerOverlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000 };
const iconPickerModalStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', borderRadius: 12, padding: 20, width: '90%', maxWidth: 450, boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)' };
const iconGridStyle: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, maxHeight: 300, overflowY: 'auto', padding: 4 };
const iconCellStyle: React.CSSProperties = { padding: 12, borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s', background: 'var(--ng-surface-panel, #fff)' };
const paginationBtnStyle: React.CSSProperties = { padding: '6px 10px', border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)', cursor: 'pointer', display: 'flex', alignItems: 'center', color: '#667085' };
