import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import ActionButton from '../../../shared/components/ActionButton';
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
  readOnly?: boolean;
  /** When true, Cancel/Save live in the modal footer instead. */
  hideFooter?: boolean;
  /** Stretch to parent height; only the field list scrolls (modal layout). */
  fillHeight?: boolean;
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
  readOnly = false,
  hideFooter = false,
  fillHeight = false,
}: ScreenFieldsPanelProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  return (
    <div style={fillHeight ? columnFillStyle : columnStyle}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: hideFooter ? '1fr' : '1fr 1fr',
          gap: 16,
          marginBottom: 16,
          flexShrink: 0,
        }}
      >
        <div>
          <h3 style={columnHeaderStyle}>Screen Fields ({screenFields.length})</h3>
          <p style={{ fontSize: 12, color: '#667085', margin: 0 }}>
            Drag to reorder. Locked fields cannot be removed.
          </p>
        </div>

        {!hideFooter && !readOnly && (
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', alignItems: 'flex-start' }}>
            <ActionButton text="Cancel" color="gray" size="md" onClick={onCancel} enabled={!saving} />
            <ActionButton
              text={saving ? 'Saving…' : 'Save Screen'}
              color="black"
              size="md"
              onClick={onSave}
              enabled={!saving && nameValid}
            />
          </div>
        )}
      </div>

      <div style={fillHeight ? listShellFillStyle : undefined}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={screenFields.map(f => f.fieldId)} strategy={verticalListSortingStrategy}>
            <div style={fillHeight ? fieldListFillStyle : fieldListStyle}>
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
    </div>
  );
}

const columnStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: 16,
  background: 'var(--ng-surface-panel, #fff)',
  minWidth: 0,
};

const columnFillStyle: React.CSSProperties = {
  ...columnStyle,
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  height: '100%',
  maxHeight: '100%',
  overflow: 'hidden',
};

const columnHeaderStyle: React.CSSProperties = {
  fontSize: 16,
  fontWeight: 600,
  marginBottom: 8,
  color: '#111827',
};

const listShellFillStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
};

const fieldListStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  maxHeight: 900,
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
