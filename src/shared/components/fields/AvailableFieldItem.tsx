import React from 'react';
import { Plus } from 'lucide-react';
type FieldDefinition = { id:string; name:string; type:string; isSystem:boolean; key:string };

interface AvailableFieldItemProps<T extends FieldDefinition> {
  field: T;
  onAdd: (field: T) => void;
}

export default function AvailableFieldItem<T extends FieldDefinition>({ field, onAdd }: AvailableFieldItemProps<T>) {
  return (
    <div style={availableFieldItemStyle}>
      <div>
        <div style={{ fontWeight: 500, fontSize: 14 }}>{field.name}</div>
        <div style={{ fontSize: 12, color: '#667085' }}>{field.type}</div>
      </div>
      <button type="button" aria-label={"Add "+field.name} onClick={() => onAdd(field)} style={addBtnStyle}>
        <Plus size={16} />
      </button>
    </div>
  );
}

// Styles from ScreenEditor
const availableFieldItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)'
};

const addBtnStyle: React.CSSProperties = {
  background: 'none',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  padding: 6,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  color: '#667085'
};
