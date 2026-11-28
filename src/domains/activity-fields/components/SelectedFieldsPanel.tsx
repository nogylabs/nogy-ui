import { Grip, X } from 'lucide-react';
import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

type FieldDefinition = {
  id: string;
  key: string;
  name: string;
  type: string;
  isSystem: boolean;
};

type SelectedField = {
  fieldId: string;
  field: FieldDefinition;
  required: boolean;
  hidden: boolean;
  orderIndex: number;
};

interface SelectedFieldsPanelProps {
  selectedFields: SelectedField[];
  onDragEnd: (event: DragEndEvent) => void;
  onRemove: (fieldId: string) => void;
  onToggleRequired: (fieldId: string) => void;
  /** Stretch to parent height; only the field list scrolls (modal layout). */
  fillHeight?: boolean;
}

export default function SelectedFieldsPanel({
  selectedFields,
  onDragEnd,
  onRemove,
  onToggleRequired,
  fillHeight = false,
}: SelectedFieldsPanelProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  return (
    <div style={fillHeight ? columnFillStyle : columnStyle}>
      <h3 style={columnHeaderStyle}>Selected Fields ({selectedFields.length})</h3>
      <p style={{ fontSize: 12, color: '#667085', marginBottom: 12, flexShrink: 0 }}>
        System fields are locked and cannot be removed. Drag to reorder.
      </p>

      <div style={fillHeight ? listShellFillStyle : undefined}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={selectedFields.map(f => f.fieldId)} strategy={verticalListSortingStrategy}>
            <div style={fillHeight ? fieldListFillStyle : fieldListStyle}>
              {selectedFields.map(selectedField => (
                <SortableFieldItem
                  key={selectedField.fieldId}
                  selectedField={selectedField}
                  onRemove={onRemove}
                  onToggleRequired={onToggleRequired}
                />
              ))}

              {selectedFields.length === 0 && (
                <div style={{ textAlign: 'center', padding: 24, color: '#667085', fontSize: 13 }}>
                  No fields selected. Add fields from the left column.
                </div>
              )}
            </div>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}

function SortableFieldItem({
  selectedField,
  onRemove,
  onToggleRequired,
}: {
  selectedField: SelectedField;
  onRemove: (fieldId: string) => void;
  onToggleRequired: (fieldId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: selectedField.fieldId,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isLocked = selectedField.field.isSystem;
  const isSummary = selectedField.field.key === 'SUMMARY';

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        ...selectedFieldItemStyle,
        background: isLocked ? '#F9FAFB' : '#fff',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}>
        <div {...attributes} {...listeners} style={{ cursor: 'grab', color: '#667085' }}>
          <Grip size={16} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 500, fontSize: 14, color: '#111827' }}>
            {selectedField.field.name}
            {isLocked && <span style={{ fontSize: 11, color: '#10B981', marginLeft: 8 }}>SYSTEM</span>}
          </div>
          <div style={{ fontSize: 12, color: '#667085' }}>
            {selectedField.field.type} &bull; {selectedField.field.key}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: isSummary ? 'not-allowed' : 'pointer' }}>
          <input
            type="checkbox"
            checked={selectedField.required}
            onChange={() => onToggleRequired(selectedField.fieldId)}
            disabled={isSummary}
            title={isSummary ? 'Summary is always required' : 'Toggle required'}
          />
          <span style={{ fontSize: 13, color: '#667085' }}>Required</span>
        </label>

        {!isLocked && (
          <button
            onClick={() => onRemove(selectedField.fieldId)}
            style={removeBtnStyle}
            title="Remove from scheme"
          >
            <X size={16} />
          </button>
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
};

const listShellFillStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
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

const selectedFieldItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 6,
  marginBottom: 8,
};

const removeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  display: 'flex',
  alignItems: 'center',
  color: '#B42318',
};
