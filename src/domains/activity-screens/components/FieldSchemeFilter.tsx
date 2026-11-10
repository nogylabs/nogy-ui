import { X } from 'lucide-react';

type FieldSchemeFilterProps = {
  fieldSchemeFilter: string;
  onFilterChange: (value: string) => void;
  showSchemeDropdown: boolean;
  filteredSchemes: any[];
  selectedFieldSchemeId: string;
  fieldSchemes: any[];
  onSchemeSelect: (schemeId: string) => void;
  onClearFilter: () => void;
};

export default function FieldSchemeFilter({
  fieldSchemeFilter,
  onFilterChange,
  showSchemeDropdown,
  filteredSchemes,
  selectedFieldSchemeId,
  fieldSchemes,
  onSchemeSelect,
  onClearFilter,
}: FieldSchemeFilterProps) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={labelStyle}>Filter by Field Scheme</label>
      <div style={{ position: 'relative' }}>
        <input
          type="text"
          value={fieldSchemeFilter}
          onChange={(e) => onFilterChange(e.target.value)}
          placeholder="Type to search field schemes..."
          style={{ ...inputStyle, width: '100%' }}
        />
        {showSchemeDropdown && (
          <div style={dropdownStyle}>
            {filteredSchemes.map(scheme => (
              <div
                key={scheme.id}
                onClick={() => onSchemeSelect(scheme.id)}
                style={dropdownItemStyle}
              >
                {scheme.name}
              </div>
            ))}
            {filteredSchemes.length === 0 && (
              <div style={dropdownItemStyle}>No schemes found</div>
            )}
          </div>
        )}
      </div>
      {selectedFieldSchemeId && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <span style={{ fontSize: 12, color: '#667085' }}>
            Selected: {fieldSchemes.find(s => s.id === selectedFieldSchemeId)?.name}
          </span>
          <button
            onClick={onClearFilter}
            style={clearFilterBtnStyle}
            title="Clear filter"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

const labelStyle: React.CSSProperties = { fontSize: 14, fontWeight: 500, color: '#344054' };
const inputStyle: React.CSSProperties = { padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none' };
const clearFilterBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 2, display: 'flex', alignItems: 'center', color: '#667085', borderRadius: 4 };
const dropdownStyle: React.CSSProperties = { position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: 6, boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', zIndex: 1000, maxHeight: 200, overflowY: 'auto' };
const dropdownItemStyle: React.CSSProperties = { padding: '8px 12px', cursor: 'pointer', fontSize: 14, color: '#344054', borderBottom: '1px solid #F3F4F6' };
