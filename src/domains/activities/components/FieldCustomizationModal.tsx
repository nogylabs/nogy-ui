import { useState } from 'react';
import { buildConfigureColumnsFieldList } from '../lib/activityTableColumns';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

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
  const [query, setQuery] = useState('');
  useCancelOnEscape(true, onClose);

  const allFields = buildConfigureColumnsFieldList({
    leadingColumns,
    availableFieldNames: availableFields.map((f) => f.name),
  });
  const selectedSet = new Set(localSelectedFields);
  const checked = [
    ...localSelectedFields.filter((field) => allFields.includes(field) || selectedSet.has(field)),
  ].filter((field, index, list) => list.indexOf(field) === index);
  const unchecked = allFields.filter((field) => !selectedSet.has(field));
  const needle = query.trim().toLowerCase();
  const visibleUnchecked = needle
    ? unchecked.filter((field) => field.toLowerCase().includes(needle))
    : unchecked;
  const visibleFields = [...checked, ...visibleUnchecked];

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
        <p style={{ fontSize: 13, color: '#667085', marginBottom: 12 }}>
          Select which columns to display in the activities table. Checked columns stay at the top.
        </p>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search columns"
          style={searchStyle}
        />
        <div style={{ maxHeight: 400, overflowY: 'auto', marginBottom: 20 }}>
          {visibleFields.length === 0 ? (
            <div style={{ fontSize: 13, color: '#667085', padding: '8px 0' }}>No columns match that search.</div>
          ) : null}
          {visibleFields.map((field) => (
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

const searchStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  marginBottom: 12,
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
};
const modalOverlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modalStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', borderRadius: 8, padding: 24, minWidth: 400, maxWidth: 600, maxHeight: '80vh', overflow: 'auto', boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)' };
const primaryButtonStyle: React.CSSProperties = { padding: '8px 16px', background: '#111827', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const secondaryButtonStyle: React.CSSProperties = { padding: '8px 16px', background: 'var(--ng-surface-panel, #fff)', color: '#344054', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer' };
