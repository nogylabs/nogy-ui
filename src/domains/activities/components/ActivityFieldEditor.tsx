import ActivityFieldRenderer from './ActivityFieldRenderer';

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
      !hiddenFieldIds.includes(field.fieldId)
  );
  const systemFields = filteredFields.filter((field) => field.isSystem);
  const customFields = filteredFields.filter((field) => !field.isSystem);

  return (
    <div style={sectionStyle}>
      <label style={labelStyle}>
        Properties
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
        <ActivityFieldGroup
          title="System Fields"
          fields={systemFields}
          isPage={isPage}
          editingField={editingField}
          editValue={editValue}
          users={users}
          onStartEdit={onStartEdit}
          onChangeValue={onChangeValue}
          onFieldSave={onFieldSave}
          onCancelEdit={onCancelEdit}
        />
        <ActivityFieldGroup
          title="Custom Fields"
          fields={customFields}
          isPage={isPage}
          editingField={editingField}
          editValue={editValue}
          users={users}
          onStartEdit={onStartEdit}
          onChangeValue={onChangeValue}
          onFieldSave={onFieldSave}
          onCancelEdit={onCancelEdit}
        />
      </div>
    </div>
  );
}

type ActivityFieldGroupProps = {
  title: string;
  fields: ActivityField[];
  isPage: boolean;
  editingField: string | null;
  editValue: any;
  users: Array<{ id: string; email: string; fullName?: string }>;
  onStartEdit: (fieldId: string, currentValue: any) => void;
  onChangeValue: (value: any) => void;
  onFieldSave: (fieldId: string, value: any) => void | false | Promise<boolean | void>;
  onCancelEdit: () => void;
};

function ActivityFieldGroup({
  title,
  fields,
  isPage,
  editingField,
  editValue,
  users,
  onStartEdit,
  onChangeValue,
  onFieldSave,
  onCancelEdit,
}: ActivityFieldGroupProps) {
  if (fields.length === 0) return null;

  return (
    <div style={isPage ? pageGroupStyle : modalGroupStyle}>
      <div style={groupTitleStyle}>{title}</div>
      {fields.map((field) => (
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
  );
}

type ActivityFieldFacadeProps = Omit<ActivityFieldGroupProps, 'title' | 'fields'> & {
  field: ActivityField;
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

const pageGroupStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
};

const modalGroupStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
};

const groupTitleStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: 0.3,
  marginBottom: 2,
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
