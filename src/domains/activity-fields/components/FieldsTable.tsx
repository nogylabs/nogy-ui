import { Pencil, Settings, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import type { FieldDefinition } from './FieldFormModal';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import SettingsListCheckbox from '../../../shared/components/settings/SettingsListCheckbox';
import {
  settingsCellStyle as cellStyle,
  settingsHeaderCellStyle as headerCellStyle,
  settingsHeaderRowStyle as headerRowStyle,
  settingsRowStyle as rowStyle,
  settingsTableContainerStyle as tableContainerStyle,
  settingsTableStyle as tableStyle,
} from '../../../shared/components/settings/settingsTableStyles';

export interface FieldsTableSelection {
  headerCheckboxRef?: React.RefObject<HTMLInputElement | null>;
  allSelectableSelected: boolean;
  someSelectableSelected?: boolean;
  toggleSelectAll: (checked: boolean) => void;
  selectedIds: Set<string>;
  toggleSelect: (id: string) => void;
  isSelectable: (field: FieldDefinition) => boolean;
}

export interface FieldsTableProps {
  fields: FieldDefinition[];
  selection: FieldsTableSelection;
  onEdit: (field: FieldDefinition) => void;
  onDelete: (field: FieldDefinition) => void;
  onDeactivate: (field: FieldDefinition) => void;
  onActivate: (fieldId: string) => void;
  onManageOptions: (field: FieldDefinition) => void;
}

export default function FieldsTable({
  fields,
  selection,
  onEdit,
  onDelete,
  onDeactivate,
  onActivate,
  onManageOptions,
}: FieldsTableProps) {
  const isFieldActive = (field: FieldDefinition) => field.settings?.isActive !== false;

  return (
    <div style={tableContainerStyle}>
      <table style={tableStyle}>
        <thead>
          <tr style={headerRowStyle}>
            <th style={{ ...headerCellStyle, width: 40, padding: '10px 8px' }}>
              <SettingsListCheckbox
                    checked={selection.allSelectableSelected}
                    indeterminate={Boolean(selection.someSelectableSelected) && !selection.allSelectableSelected}
                    onChange={(v) => selection.toggleSelectAll(v)}
                    aria-label="Select all fields"
                  />
            </th>
            <th style={headerCellStyle}>Name</th>
            <th style={headerCellStyle}>Key</th>
            <th style={headerCellStyle}>Type</th>
            <th style={headerCellStyle}>UI Hint</th>
            <th style={{ ...headerCellStyle, width: 100, textAlign: 'center' }}>System?</th>
            <th style={{ ...headerCellStyle, width: 120 }}>Updated</th>
            <th style={{ ...headerCellStyle, width: 180, textAlign: 'right' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((field) => {
            const isActive = isFieldActive(field);
            const hasOptions = ['SINGLE_SELECT', 'MULTI_SELECT'].includes(field.type);
            const isSelected = selection.selectedIds.has(field.id);
            const canSelect = selection.isSelectable(field);
            const canDelete = !field.isSystem && !(field._count && field._count.values > 0);

            return (
              <tr key={field.id} style={{ ...rowStyle, background: isSelected ? '#EFF6FF' : undefined }}>
                <td
                  style={{ ...cellStyle, width: 40, padding: '10px 8px' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <SettingsListCheckbox
                    checked={isSelected}
                    disabled={!canSelect}
                    onChange={() => selection.toggleSelect(field.id)}
                    aria-label={`Select ${field.name}`}
                  />
                </td>
                <td style={cellStyle}>
                  <div style={{ fontWeight: 500, color: '#111827', opacity: isActive ? 1 : 0.5 }}>
                    {field.name}
                    {!isActive && (
                      <span style={{ fontSize: 12, color: '#F59E0B', marginLeft: 8 }}>(Inactive)</span>
                    )}
                  </div>
                </td>
                <td style={cellStyle}>
                  <code
                    style={{
                      fontSize: 12,
                      color: '#667085',
                      background: '#F9FAFB',
                      padding: '2px 6px',
                      borderRadius: 4,
                    }}
                  >
                    {field.key}
                  </code>
                </td>
                <td style={cellStyle}>
                  <span style={{ fontSize: 13, color: '#344054' }}>
                    {field.key === 'PARENT' ? 'PARENT_SINGLE' : field.type}
                  </span>
                </td>
                <td style={cellStyle}>
                  <span style={{ fontSize: 13, color: '#667085' }}>{field.uiHint}</span>
                </td>
                <td style={{ ...cellStyle, textAlign: 'center' }}>
                  {field.isSystem ? (
                    <span style={{ fontSize: 12, color: '#10B981', fontWeight: 500 }}>✓ System</span>
                  ) : (
                    <span style={{ fontSize: 12, color: '#667085' }}>Custom</span>
                  )}
                </td>
                <td style={cellStyle}>
                  <div style={{ fontSize: 13, color: '#667085' }}>
                    {new Date(field.updatedAt).toLocaleDateString()}
                  </div>
                </td>
                <td style={{ ...cellStyle, textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    {hasOptions && (
                      <ActionIconButton
                        icon={Settings}
                        onClick={() => onManageOptions(field)}
                        title="Manage Options"
                      />
                    )}
                    {!field.isSystem && (
                      <ActionIconButton icon={Pencil} onClick={() => onEdit(field)} title="Edit" />
                    )}
                    {!field.isSystem && (
                      <>
                        {isActive ? (
                          <ActionIconButton
                            icon={ToggleRight}
                            onClick={() => onDeactivate(field)}
                            title="Deactivate"
                            color="#10B981"
                          />
                        ) : (
                          <ActionIconButton
                            icon={ToggleLeft}
                            onClick={() => onActivate(field.id)}
                            title="Activate"
                          />
                        )}
                        <ActionIconButton
                          icon={Trash2}
                          onClick={() => onDelete(field)}
                          title="Delete"
                          color="#B42318"
                          disabled={!canDelete}
                        />
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
