import { useState } from 'react';
import { buildConfigureColumnsFieldList } from '../lib/activityTableColumns';

type FieldDefinition = {
  id: string;
  key: string;
  name: string;
  type: string;
  isSystem: boolean;
};

type FieldCustomizationModalProps = {
  availableFields: FieldDefinition[];
  selectedFields: string[];
  onSave: (fields: string[]) => void;
  onClose: () => void;
  /** e.g. Search global list includes Workspace first. */
  leadingColumns?: string[];
};

export default function FieldCustomizationModal({
  availableFields,
  selectedFields,
  onSave,
  onClose,
  leadingColumns = [],
}: FieldCustomizationModalProps) {
  const [localSelectedFields, setLocalSelectedFields] = useState<string[]>(selectedFields);

  const allFields = buildConfigureColumnsFieldList({
    leadingColumns,
    availableFieldNames: availableFields.map((f) => f.name),
  });

  const toggleField = (field: string) => {
    if (localSelectedFields.includes(field)) {
      setLocalSelectedFields(localSelectedFields.filter((f) => f !== field));
    } else {
      setLocalSelectedFields([...localSelectedFields, field]);
    }
  };

  return (
    <div style={modalOverlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Configure Columns</h3>
        <p style={{ fontSize: 13, color: '#667085', marginBottom: 20 }}>
          Select which columns to display in the activities table
        </p>
        <div style={{ maxHeight: 400, overflowY: 'auto', marginBottom: 20 }}>
          {allFields.map((field) => (
            <label
              key={field}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '8px 0',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={localSelectedFields.includes(field)}
                onChange={() => toggleField(field)}
              />
              <span style={{ fontSize: 14 }}>{field}</span>
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={secondaryButtonStyle}>
            Cancel
          </button>
          <button
            onClick={() => {
              onSave(localSelectedFields);
              onClose();
            }}
            style={primaryButtonStyle}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

const modalOverlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modalStyle: React.CSSProperties = { background: '#fff', borderRadius: 8, padding: 24, minWidth: 400, maxWidth: 600, maxHeight: '80vh', overflow: 'auto', boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)' };
const primaryButtonStyle: React.CSSProperties = { padding: '8px 16px', background: '#111827', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const secondaryButtonStyle: React.CSSProperties = { padding: '8px 16px', background: '#fff', color: '#344054', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer' };
