import AvailableFieldItem from './ScreenField/AvailableFieldItem';
import FieldSchemeFilter from './FieldSchemeFilter';
import type { FieldDefinition } from './ScreenField/SortableScreenField';

type AvailableFieldsPanelProps = {
  fieldSchemeFilter: string;
  onFilterChange: (value: string) => void;
  showSchemeDropdown: boolean;
  filteredSchemes: any[];
  selectedFieldSchemeId: string;
  fieldSchemes: any[];
  onSchemeSelect: (schemeId: string) => void;
  onClearFilter: () => void;
  availableForSelection: FieldDefinition[];
  onAddField: (field: FieldDefinition) => void;
  onIncludeAll: () => void;
};

export default function AvailableFieldsPanel({
  fieldSchemeFilter,
  onFilterChange,
  showSchemeDropdown,
  filteredSchemes,
  selectedFieldSchemeId,
  fieldSchemes,
  onSchemeSelect,
  onClearFilter,
  availableForSelection,
  onAddField,
  onIncludeAll,
}: AvailableFieldsPanelProps) {
  return (
    <div style={columnStyle}>
      <h3 style={columnHeaderStyle}>Available Fields</h3>

      <FieldSchemeFilter
        fieldSchemeFilter={fieldSchemeFilter}
        onFilterChange={onFilterChange}
        showSchemeDropdown={showSchemeDropdown}
        filteredSchemes={filteredSchemes}
        selectedFieldSchemeId={selectedFieldSchemeId}
        fieldSchemes={fieldSchemes}
        onSchemeSelect={onSchemeSelect}
        onClearFilter={onClearFilter}
      />

      <div style={fieldListStyle}>
        {availableForSelection.map(field => (
          <AvailableFieldItem
            key={field.id}
            field={field}
            onAdd={onAddField}
          />
        ))}
      </div>
      {availableForSelection.length > 0 && (
        <button onClick={onIncludeAll} style={includeAllBtnStyle}>
          Include All ({availableForSelection.length})
        </button>
      )}
    </div>
  );
}

const columnStyle: React.CSSProperties = { border: '1px solid #EAECF0', borderRadius: 8, padding: 16, background: 'var(--ng-surface-panel, #fff)' };
const columnHeaderStyle: React.CSSProperties = { fontSize: 16, fontWeight: 600, marginBottom: 12, color: '#111827' };
const fieldListStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 900, overflowY: 'auto' };
const includeAllBtnStyle: React.CSSProperties = { width: '100%', padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: '#F9FAFB', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer', marginTop: 12 };
