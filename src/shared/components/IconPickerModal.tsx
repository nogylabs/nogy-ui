import { useMemo, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { curatedIcons } from './curatedIcons';
import { getIconPage, type IconPickerCatalog } from './iconPickerCatalog';

type IconPickerModalProps = {
  selectedIcon: string;
  onSelect: (iconName: string) => void;
  onClose: () => void;
  catalog?: IconPickerCatalog;
};

export default function IconPickerModal({
  selectedIcon,
  onSelect,
  onClose,
  catalog = curatedIcons,
}: IconPickerModalProps) {
  const [iconSearch, setIconSearch] = useState('');
  const [iconPage, setIconPage] = useState(0);

  const { entries, totalPages } = useMemo(
    () => getIconPage(catalog, iconSearch, iconPage),
    [catalog, iconSearch, iconPage],
  );

  return (
    <div style={iconPickerOverlayStyle} onClick={onClose}>
      <div style={iconPickerModalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h4 style={{ fontSize: 16, fontWeight: 600 }}>Select Icon</h4>
          <button type="button" onClick={onClose} style={closeBtnStyle} aria-label="Close icon picker">
            <X size={18} />
          </button>
        </div>

        <input
          type="text"
          value={iconSearch}
          onChange={(e) => { setIconSearch(e.target.value); setIconPage(0); }}
          placeholder="Search icons..."
          aria-label="Search icons"
          style={{ ...inputStyle, marginBottom: 12 }}
          autoFocus
        />

        <div style={iconGridStyle}>
          {entries.map(([iconName, IconComponent]) => {
            const isSelected = selectedIcon === iconName || selectedIcon === IconComponent.displayName;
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
                aria-label={iconName}
                aria-pressed={isSelected}
              >
                <IconComponent size={24} aria-hidden="true" />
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
              aria-label="Previous icon page"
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
              aria-label="Next icon page"
              style={paginationBtnStyle}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {totalPages === 0 && (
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
