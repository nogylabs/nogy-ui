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
  onStartEdit: (fieldId: string, currentValue: any) => void;
  onChangeValue: (value: any) => void;
  onFieldSave: (fieldId: string, value: any) => void;
  onCancelEdit: () => void;
}

export default function ActivityFieldEditor({
  fields,
  editingField,
  editValue,
  users,
  saveStatus,
  variant = 'modal',
  onStartEdit,
  onChangeValue,
  onFieldSave,
  onCancelEdit,
}: ActivityFieldEditorProps) {
  const isPage = variant === 'page';
  const filteredFields = fields.filter(
    (field) => field.fieldName !== 'Summary' && field.fieldName !== 'Description'
  );

  return (
    <div style={sectionStyle}>
      <label style={labelStyle}>
        Details
        {saveStatus && (
          <span
            style={{
              fontSize: 12,
              color: saveStatus === 'Saved' ? '#10B981' : '#EF4444',
              marginLeft: 8,
            }}
          >
            {saveStatus}
          </span>
        )}
      </label>
      <div style={isPage ? pageContainerStyle : modalContainerStyle}>
        {filteredFields.map((field) => (
          <div key={field.fieldId} style={isPage ? pageItemStyle : modalItemStyle}>
            <div style={isPage ? pageFieldNameStyle : modalFieldNameStyle}>
              {field.fieldName}
            </div>
            <div style={isPage ? pageFieldValueStyle : modalFieldValueStyle}>
              <ActivityFieldRenderer
                field={field}
                editingField={editingField}
                editValue={editValue}
                users={users}
                onChange={(value) => onChangeValue(value)}
                onBlur={() => {
                  if (editValue !== null) {
                    onFieldSave(field.fieldId, editValue);
                  }
                  onCancelEdit();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (editValue !== null) {
                      onFieldSave(field.fieldId, editValue);
                    }
                    onCancelEdit();
                  }
                }}
                onStartEdit={(fieldId, currentValue) => {
                  onStartEdit(fieldId, currentValue);
                }}
              />
            </div>
          </div>
        ))}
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
  gap: 8,
};

const pageItemStyle: React.CSSProperties = {
  padding: 12,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 6,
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
