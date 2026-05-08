import { Pencil, Settings, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import type { FieldDefinition } from './FieldFormModal';
import ActionIconButton from '../../../shared/components/ActionIconButton';

export interface FieldsTableProps {
  fields: FieldDefinition[];
  onEdit: (field: FieldDefinition) => void;
  onDelete: (field: FieldDefinition) => void;
  onDeactivate: (field: FieldDefinition) => void;
  onActivate: (fieldId: string) => void;
  onManageOptions: (field: FieldDefinition) => void;
}

export default function FieldsTable({
  fields,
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
          <tr style={theadRowStyle}>
            <th style={thStyle}>Name</th>
            <th style={thStyle}>Key</th>
            <th style={thStyle}>Type</th>
            <th style={thStyle}>UI Hint</th>
            <th style={{ ...thStyle, width: 100, textAlign: 'center' }}>System?</th>
            <th style={{ ...thStyle, width: 120 }}>Updated</th>
            <th style={{ ...thStyle, width: 180, textAlign: 'right' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((field) => {
            const isActive = isFieldActive(field);
            const hasOptions = ['SINGLE_SELECT', 'MULTI_SELECT'].includes(field.type);

            return (
              <tr key={field.id} style={tbodyRowStyle}>
                <td style={tdStyle}>
                  <div style={{ fontWeight: 500, color: '#111827', opacity: isActive ? 1 : 0.5 }}>
                    {field.name}
                    {!isActive && <span style={{ fontSize: 12, color: '#F59E0B', marginLeft: 8 }}>(Inactive)</span>}
                  </div>
                </td>
                <td style={tdStyle}>
                  <code style={{ fontSize: 12, color: '#667085', background: '#F9FAFB', padding: '2px 6px', borderRadius: 4 }}>{field.key}</code>
                </td>
                <td style={tdStyle}>
                  <span style={{ fontSize: 13, color: '#344054' }}>
                    {field.key === 'PARENT' ? 'PARENT_SINGLE' : field.type}
                  </span>
                </td>
                <td style={tdStyle}>
                  <span style={{ fontSize: 13, color: '#667085' }}>{field.uiHint}</span>
                </td>
                <td style={{ ...tdStyle, textAlign: 'center' }}>
                  {field.isSystem ? (
                    <span style={{ fontSize: 12, color: '#10B981', fontWeight: 500 }}>✓ System</span>
                  ) : (
                    <span style={{ fontSize: 12, color: '#667085' }}>Custom</span>
                  )}
                </td>
                <td style={tdStyle}>
                  <div style={{ fontSize: 13, color: '#667085' }}>{new Date(field.updatedAt).toLocaleDateString()}</div>
                </td>
                <td style={{ ...tdStyle, textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    {hasOptions && (
                      <ActionIconButton icon={Settings} onClick={() => onManageOptions(field)} title="Manage Options" />
                    )}
                    {!field.isSystem && (
                      <ActionIconButton icon={Pencil} onClick={() => onEdit(field)} title="Edit" />
                    )}
                    {!field.isSystem && (
                      <>
                        {isActive ? (
                          <ActionIconButton icon={ToggleRight} onClick={() => onDeactivate(field)} title="Deactivate" color="#10B981" />
                        ) : (
                          <ActionIconButton icon={ToggleLeft} onClick={() => onActivate(field.id)} title="Activate" />
                        )}
                        <ActionIconButton icon={Trash2} onClick={() => onDelete(field)} title="Delete" color="#B42318" disabled={!!(field._count && field._count.values > 0)} />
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

const tableContainerStyle: React.CSSProperties = { background: '#fff', border: '1px solid #EAECF0', borderRadius: 8, overflow: 'hidden' };
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse' };
const theadRowStyle: React.CSSProperties = { background: '#F9FAFB', borderBottom: '1px solid #EAECF0' };
const thStyle: React.CSSProperties = { padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#667085', textTransform: 'uppercase', letterSpacing: '0.5px' };
const tbodyRowStyle: React.CSSProperties = { borderBottom: '1px solid #EAECF0' };
const tdStyle: React.CSSProperties = { padding: '16px', fontSize: 14, color: '#344054' };
