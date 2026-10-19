import ActivityFieldRenderer from './ActivityFieldRenderer';

/** NG-402: rendered in the top Properties rail (Additional Properties), not this list. */
const RAIL_MANAGED_FIELD_KEYS = new Set(['ASSIGNEE', 'REPORTER', 'PARENT', 'LABELS']);

function isRailManagedField(field: { fieldKey: string; fieldName: string }): boolean {
  const key = field.fieldKey?.toUpperCase();
  if (key && RAIL_MANAGED_FIELD_KEYS.has(key)) return true;
  const name = field.fieldName?.trim().toLowerCase();
  return name === 'assignee' || name === 'reporter' || name === 'parent' || name === 'labels';
}

interface ActivityField {
  fieldId: string;
  fieldName: string;
  fieldKey: string;
  value: any;
  isEditable: boolean;
  isSystem: boolean;
  fieldType: string;
  required: boolean;
  options?: Array<{ id: string; label: string; color?: string }>;
  settings?: any;
  uiHint?: string;
}

interface ActivityFieldEditorProps {
  fields: ActivityField[];
  editingField: string | null;
  editValue: any;
  users: Array<{ id: string; email: string; fullName?: string }>;
  saveStatus?: string;
  variant?: 'page' | 'modal';
  hiddenFieldIds?: string[];
  onStartEdit: (fieldId: string, currentValue: any) => void;
  onChangeValue: (value: any) => void;
  onFieldSave: (fieldId: string, value: any) => void | false | Promise<boolean | void>;
  onCancelEdit: () => void;
}

export default function ActivityFieldEditor({
  fields,
  editingField,
  editValue,
  users,
  saveStatus,
  variant = 'modal',
  hiddenFieldIds = [],
  onStartEdit,
  onChangeValue,
  onFieldSave,
  onCancelEdit,
}: ActivityFieldEditorProps) {
  const isPage = variant === 'page';
  const filteredFields = fields.filter(
    (field) =>
      field.fieldName !== 'Summary' &&
      field.fieldName !== 'Description' &&
      !isRailManagedField(field) &&
      !hiddenFieldIds.includes(field.fieldId)
  );
  const customFields = filteredFields.filter((field) => !field.isSystem);

  if (customFields.length === 0) return null;

  return (
    <div style={sectionStyle}>
      <label style={labelStyle}>
        Additional Properties
        {saveStatus && (
          <span
            style={{
              fontSize: 12,
              color: saveStatus === 'Saved' ? '#10B981' : saveStatus === 'Saving...' ? '#667085' : '#EF4444',
              marginLeft: 8,
            }}
          >
            {saveStatus}
          </span>
        )}
      </label>
      <div style={isPage ? pageContainerStyle : modalContainerStyle}>
        {customFields.map((field) => (
          <ActivityFieldFacade
            key={field.fieldId}
            field={field}
            isPage={isPage}
            editingField={editingField}
            editValue={editValue}
            users={users}
            onStartEdit={onStartEdit}
            onChangeValue={onChangeValue}
            onFieldSave={onFieldSave}
            onCancelEdit={onCancelEdit}
          />
        ))}
      </div>
    </div>
  );
}

type ActivityFieldFacadeProps = {
  field: ActivityField;
  isPage: boolean;
  editingField: string | null;
  editValue: any;
  users: Array<{ id: string; email: string; fullName?: string }>;
  onStartEdit: (fieldId: string, currentValue: any) => void;
  onChangeValue: (value: any) => void;
  onFieldSave: (fieldId: string, value: any) => void | false | Promise<boolean | void>;
  onCancelEdit: () => void;
};

function ActivityFieldFacade({
  field,
  isPage,
  editingField,
  editValue,
  users,
  onStartEdit,
  onChangeValue,
  onFieldSave,
  onCancelEdit,
}: ActivityFieldFacadeProps) {
  return (
    <div style={isPage ? pageItemStyle : modalItemStyle}>
      <div style={isPage ? pageFieldNameStyle : modalFieldNameStyle}>
        {field.fieldName}
        {field.required && <span style={requiredStyle}> *</span>}
      </div>
      <div style={isPage ? pageFieldValueStyle : modalFieldValueStyle}>
        <ActivityFieldRenderer
          field={field}
          editingField={editingField}
          editValue={editValue}
          users={users}
          onChange={(value) => onChangeValue(value)}
          onCommit={(value) => {
            onFieldSave(field.fieldId, value);
            onCancelEdit();
          }}
          onKeyDown={(e, value) => {
            if (e.key === 'Enter') {
              onFieldSave(field.fieldId, value);
              onCancelEdit();
            }
          }}
          onStartEdit={(fieldId, currentValue) => {
            onStartEdit(fieldId, currentValue);
          }}
        />
      </div>
    </div>
  );
}

const sectionStyle: React.CSSProperties = {
  marginBottom: 24,
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 500,
  color: '#344054',
  marginBottom: 8,
};

const pageContainerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
};

const pageItemStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
};

const pageFieldNameStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 500,
  color: '#667085',
  marginBottom: 4,
};

const pageFieldValueStyle: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 500,
  color: '#111827',
};

const modalContainerStyle: React.CSSProperties = {
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  overflow: 'hidden',
};

const modalItemStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 2fr',
  padding: 12,
  borderBottom: '1px solid #EAECF0',
  fontSize: 14,
};

const modalFieldNameStyle: React.CSSProperties = {
  fontWeight: 500,
  color: '#344054',
};

const modalFieldValueStyle: React.CSSProperties = {
  color: '#344054',
};

const requiredStyle: React.CSSProperties = {
  color: '#B42318',
};
