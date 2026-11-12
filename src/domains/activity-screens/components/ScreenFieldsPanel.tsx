import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import SortableScreenField from './ScreenField/SortableScreenField';
import type { ScreenField, FieldConfiguration } from './ScreenField/SortableScreenField';

type ScreenFieldsPanelProps = {
  screenFields: ScreenField[];
  fieldConfigurations: Record<string, FieldConfiguration>;
  onDragEnd: (event: DragEndEvent) => void;
  onRemove: (fieldId: string) => void;
  onToggleRequired: (fieldId: string) => void;
  onConfigure: (screenField: ScreenField) => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
  nameValid: boolean;
};

export default function ScreenFieldsPanel({
  screenFields,
  fieldConfigurations,
  onDragEnd,
  onRemove,
  onToggleRequired,
  onConfigure,
  onCancel,
  onSave,
  saving,
  nameValid,
}: ScreenFieldsPanelProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  return (
    <div style={columnStyle}>
      {/* First row: Header and buttons (50% - 50%) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        {/* Left column: Screen Fields header */}
        <div>
          <h3 style={columnHeaderStyle}>Screen Fields ({screenFields.length})</h3>
          <p style={{ fontSize: 12, color: '#667085' }}>
            Drag to reorder. Locked fields can't be removed.
          </p>
        </div>

        {/* Right column: Action buttons */}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', alignItems: 'flex-start' }}>
          <button onClick={onCancel} style={cancelBtnStyle}>
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving || !nameValid}
            style={{
              ...saveBtnStyle,
              opacity: !nameValid ? 0.5 : 1,
            }}
          >
            {saving ? 'Saving...' : 'Save Screen'}
          </button>
        </div>
      </div>

      {/* Second row: Fields list (100%) */}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={screenFields.map(f => f.fieldId)} strategy={verticalListSortingStrategy}>
          <div style={fieldListStyle}>
            {screenFields.map(screenField => (
              <SortableScreenField
                key={screenField.fieldId}
                screenField={screenField}
                onRemove={onRemove}
                onToggleRequired={onToggleRequired}
                onConfigure={onConfigure}
                fieldConfigurations={fieldConfigurations}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

const columnStyle: React.CSSProperties = { border: '1px solid #EAECF0', borderRadius: 8, padding: 16, background: 'var(--ng-surface-panel, #fff)' };
const columnHeaderStyle: React.CSSProperties = { fontSize: 16, fontWeight: 600, marginBottom: 12, color: '#111827' };
const fieldListStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 900, overflowY: 'auto' };
const cancelBtnStyle: React.CSSProperties = { padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const saveBtnStyle: React.CSSProperties = { padding: '8px 16px', border: 'none', borderRadius: 6, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
