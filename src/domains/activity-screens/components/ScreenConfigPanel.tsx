import { X, Plus } from 'lucide-react';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import SortableScreenField from './ScreenField/SortableScreenField';
import type { ScreenField, FieldConfiguration } from './ScreenField/SortableScreenField';

export interface ScreenConfigPanelProps {
  selectedTypeId: string;
  activityTypes: any[];
  selectedScreen: any;
  selectedScreenId: string | null;
  screenSearchQuery: string;
  screens: any[];
  screenFields: ScreenField[];
  fieldConfigurations: Record<string, FieldConfiguration>;
  fieldSchemes: any[];
  fieldSchemeFilter: string;
  selectedFieldSchemeId: string;
  showSchemeDropdown: boolean;
  filteredSchemes: any[];
  fieldSearchQuery: string;
  showCreateScreen: boolean;
  availableFieldsForSelection: any[];
  onScreenSelect: (screen: any) => void;
  onScreenClear: () => void;
  onScreenSearchChange: (query: string) => void;
  onCreateScreenClick: () => void;
  onDragEnd: (event: DragEndEvent) => void;
  onToggleRequired: (fieldId: string) => void;
  onConfigure: (screenField: ScreenField) => void;
  onRemoveField: (fieldId: string) => void;
  onFieldSchemeFilterChange: (value: string) => void;
  onFieldSchemeSelect: (schemeId: string) => void;
  onClearFieldSchemeFilter: () => void;
  onFieldSearchChange: (query: string) => void;
  onAddField: (fieldId: string) => void;
}

export default function ScreenConfigPanel({
  selectedTypeId,
  activityTypes,
  selectedScreen,
  screenSearchQuery,
  screens,
  screenFields,
  fieldConfigurations,
  fieldSchemeFilter,
  selectedFieldSchemeId,
  showSchemeDropdown,
  filteredSchemes,
  fieldSearchQuery,
  fieldSchemes,
  availableFieldsForSelection,
  onScreenSelect,
  onScreenClear,
  onScreenSearchChange,
  onCreateScreenClick,
  onDragEnd,
  onToggleRequired,
  onConfigure,
  onRemoveField,
  onFieldSchemeFilterChange,
  onFieldSchemeSelect,
  onClearFieldSchemeFilter,
  onFieldSearchChange,
  onAddField,
}: ScreenConfigPanelProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  return (
    <div style={screenConfigStyle}>
      <div style={screenConfigHeaderStyle}>
        <h3 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>
          Screen for {activityTypes.find(t => t.id === selectedTypeId)?.name}
        </h3>
      </div>

      <div style={screenSelectorStyle}>
        <div style={fieldStyle}>
          <label style={labelStyle}>Screen</label>
          <div style={screenSearchContainerStyle}>
            {selectedScreen && (
              <div style={screenTagStyle}>
                <span>{selectedScreen.name}</span>
                <button onClick={onScreenClear} style={tagCloseButtonStyle}>×</button>
              </div>
            )}
            {!selectedScreen && (
              <div style={screenSearchInputContainerStyle}>
                <input
                  type="text"
                  value={screenSearchQuery}
                  onChange={(e) => onScreenSearchChange(e.target.value)}
                  placeholder="Search for a screen..."
                  style={inputStyle}
                />
                {screenSearchQuery && (
                  <div style={screenSearchResultsStyle}>
                    {screens
                      .filter(screen => screen.name.toLowerCase().includes(screenSearchQuery.toLowerCase()))
                      .slice(0, 5)
                      .map(screen => (
                        <div key={screen.id} onClick={() => onScreenSelect(screen)} style={screenSearchResultItemStyle}>
                          {screen.name}
                        </div>
                      ))}
                    {screens.filter(screen => screen.name.toLowerCase().includes(screenSearchQuery.toLowerCase())).length === 0 && (
                      <div onClick={onCreateScreenClick} style={createScreenOptionStyle}>
                        + Create "{screenSearchQuery}" (Standard Screen)
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={twoPanelLayoutStyle}>
        {/* Left Panel: Screen Fields with drag-to-reorder */}
        <div style={leftPanelStyle}>
          <div style={panelHeaderStyle}>
            <div>
              <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Screen Fields ({screenFields.length})</h4>
              <p style={{ fontSize: 11, color: '#667085', margin: '4px 0 0' }}>Drag to reorder. Locked fields can't be removed.</p>
            </div>
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={screenFields.map(f => f.fieldId)} strategy={verticalListSortingStrategy}>
              <div style={fieldsListStyle}>
                {screenFields.map(screenField => (
                  <SortableScreenField
                    key={screenField.fieldId}
                    screenField={screenField}
                    onRemove={onRemoveField}
                    onToggleRequired={onToggleRequired}
                    onConfigure={onConfigure}
                    fieldConfigurations={fieldConfigurations}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>

        {/* Right Panel: Available Fields */}
        <div style={rightPanelStyle}>
          <div style={panelHeaderStyle}>
            <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Available Fields</h4>
          </div>

          <div style={{ padding: '12px 16px', borderBottom: '1px solid #EAECF0' }}>
            <label style={labelStyle}>Filter by Field Scheme</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                value={fieldSchemeFilter}
                onChange={(e) => onFieldSchemeFilterChange(e.target.value)}
                placeholder="Type to search field schemes..."
                style={{...inputStyle, width: '100%'}}
              />
              {showSchemeDropdown && (
                <div style={dropdownStyle}>
                  {filteredSchemes.map(scheme => (
                    <div key={scheme.id} onClick={() => onFieldSchemeSelect(scheme.id)} style={dropdownItemStyle}>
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
                <button onClick={onClearFieldSchemeFilter} style={clearFilterBtnStyle} title="Clear filter">
                  <X size={14} />
                </button>
              </div>
            )}
          </div>

          <div style={{ padding: '12px 16px', borderBottom: '1px solid #EAECF0' }}>
            <input
              type="text"
              value={fieldSearchQuery}
              onChange={(e) => onFieldSearchChange(e.target.value)}
              placeholder="Search fields..."
              style={{...inputStyle, width: '100%'}}
            />
          </div>

          <div style={fieldsListStyle}>
            {availableFieldsForSelection
              .filter(field => !fieldSearchQuery || field.name.toLowerCase().includes(fieldSearchQuery.toLowerCase()))
              .map(field => (
                <div key={field.id} style={availableFieldItemStyle}>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: 14 }}>{field.name}</div>
                    <div style={{ fontSize: 12, color: '#667085' }}>{field.type}</div>
                  </div>
                  <button onClick={() => onAddField(field.id)} style={addBtnStyle}>
                    <Plus size={16} />
                  </button>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
const labelStyle: React.CSSProperties = { fontSize: 13, fontWeight: 500, color: '#344054' };
const inputStyle: React.CSSProperties = { padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none' };
const screenConfigStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16, flex: 1 };
const screenConfigHeaderStyle: React.CSSProperties = { padding: '16px 0', borderBottom: '1px solid #EAECF0' };
const screenSelectorStyle: React.CSSProperties = { padding: '16px', background: '#F9FAFB', borderRadius: 8 };
const twoPanelLayoutStyle: React.CSSProperties = { display: 'grid', gridTemplateColumns: '66% 33%', gap: 16, minHeight: 400 };
const leftPanelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column' };
const rightPanelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column' };
const panelHeaderStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#F9FAFB', borderBottom: '1px solid #EAECF0', borderRadius: '8px 8px 0 0' };
const fieldsListStyle: React.CSSProperties = { maxHeight: 600, overflowY: 'auto', padding: '8px' };
const availableFieldItemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 12, border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)' };
const addBtnStyle: React.CSSProperties = { background: 'none', border: '1px solid #EAECF0', borderRadius: 6, padding: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', color: '#667085' };
const screenSearchContainerStyle: React.CSSProperties = { position: 'relative', width: '100%' };
const screenTagStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: '#F0F9FF', border: '1px solid #6C8EBF', borderRadius: 6, fontSize: 14, color: '#111827' };
const tagCloseButtonStyle: React.CSSProperties = { background: 'none', border: 'none', color: '#667085', cursor: 'pointer', fontSize: 16, padding: 0, width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center' };
const screenSearchInputContainerStyle: React.CSSProperties = { position: 'relative', width: '100%' };
const screenSearchResultsStyle: React.CSSProperties = { position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: 6, boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', zIndex: 10, maxHeight: 200, overflowY: 'auto' };
const screenSearchResultItemStyle: React.CSSProperties = { padding: '8px 12px', cursor: 'pointer', fontSize: 14, color: '#111827', borderBottom: '1px solid #F3F4F6' };
const createScreenOptionStyle: React.CSSProperties = { padding: '8px 12px', cursor: 'pointer', fontSize: 14, color: '#10B981', background: '#F0FDF4', borderBottom: '1px solid #F3F4F6', fontWeight: 500 };
const dropdownStyle: React.CSSProperties = { position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: 6, boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', zIndex: 1000, maxHeight: 200, overflowY: 'auto' };
const dropdownItemStyle: React.CSSProperties = { padding: '8px 12px', cursor: 'pointer', fontSize: 14, color: '#344054', borderBottom: '1px solid #F3F4F6' };
const clearFilterBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 2, display: 'flex', alignItems: 'center', color: '#667085', borderRadius: 4 };
