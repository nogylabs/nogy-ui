import { Plus } from 'lucide-react';

type FieldDefinition = {
  id: string;
  key: string;
  name: string;
  type: string;
  isSystem: boolean;
};

interface AvailableFieldsPanelProps {
  fields: FieldDefinition[];
  onAddField: (field: FieldDefinition) => void;
  /** Stretch to parent height; only the field list scrolls (modal layout). */
  fillHeight?: boolean;
}

export default function AvailableFieldsPanel({
  fields,
  onAddField,
  fillHeight = false,
}: AvailableFieldsPanelProps) {
  return (
    <div style={fillHeight ? columnFillStyle : columnStyle}>
      <h3 style={columnHeaderStyle}>Available Fields</h3>
      <div style={fillHeight ? fieldListFillStyle : fieldListStyle}>
        {fields.map(field => (
          <div key={field.id} style={availableFieldItemStyle}>
            <div>
              <div style={{ fontWeight: 500, fontSize: 14 }}>{field.name}</div>
              <div style={{ fontSize: 12, color: '#667085' }}>
                {field.type} &bull; {field.key}
              </div>
            </div>
            <button
              onClick={() => onAddField(field)}
              style={addBtnStyle}
              title="Add to scheme"
            >
              <Plus size={16} />
            </button>
          </div>
        ))}

        {fields.length === 0 && (
          <div style={{ textAlign: 'center', padding: 24, color: '#667085', fontSize: 13 }}>
            All fields have been added to this scheme
          </div>
        )}
      </div>
    </div>
  );
}

const columnStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: 16,
  background: 'var(--ng-surface-panel, #fff)',
};

const columnFillStyle: React.CSSProperties = {
  ...columnStyle,
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  height: '100%',
  maxHeight: '100%',
  overflow: 'hidden',
  minWidth: 0,
};

const columnHeaderStyle: React.CSSProperties = {
  fontSize: 16,
  fontWeight: 600,
  marginBottom: 12,
  color: '#111827',
  flexShrink: 0,
};

const fieldListStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  maxHeight: 500,
  overflowY: 'auto',
};

const fieldListFillStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
};

const availableFieldItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
};

const addBtnStyle: React.CSSProperties = {
  background: 'none',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  padding: 6,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  color: '#667085',
};
