import React from 'react';
import UserSelector from '../../../shared/components/UserSelector';
import ActivitySelector, { ActivitySelectorItem } from '../../../shared/components/ActivitySelector';

interface Field {
  fieldId: string;
  fieldName: string;
  fieldKey: string;
  fieldType: string;
  value: any;
  isEditable: boolean;
  isSystem: boolean;
  required: boolean;
  options?: Array<{ id: string; label: string; color?: string; }>;
  settings?: any;
  uiHint?: string;
}

interface ActivityFieldRendererProps {
  field: Field;
  editingField: string | null;
  editValue: any;
  users: Array<{ id: string; email: string; fullName?: string; }>;
  onChange: (value: any) => void;
  onCommit: (value: any) => void;
  onKeyDown: (e: React.KeyboardEvent, value: any) => void;
  onStartEdit: (fieldId: string, currentValue: any) => void;
}

const inputStyle: React.CSSProperties = { 
  width: '100%', 
  padding: '8px 12px', 
  border: '1px solid #EAECF0', 
  borderRadius: 6, 
  fontSize: 14, 
  outline: 'none' 
};

const textareaStyle: React.CSSProperties = { 
  width: '100%', 
  padding: '8px 12px', 
  border: '1px solid #EAECF0', 
  borderRadius: 6, 
  fontSize: 14, 
  outline: 'none', 
  fontFamily: 'inherit', 
  resize: 'vertical' 
};

const selectStyle: React.CSSProperties = { 
  width: '100%', 
  padding: '8px 12px', 
  border: '1px solid #EAECF0', 
  borderRadius: 6, 
  fontSize: 14, 
  outline: 'none', 
  background: '#fff' 
};

export default function ActivityFieldRenderer({
  field,
  editingField,
  editValue,
  users,
  onChange,
  onCommit,
  onKeyDown,
  onStartEdit
}: ActivityFieldRendererProps) {
  const isEditing = editingField === field.fieldId;
  const value = editValue !== null ? editValue : field.value || '';
  const displayValue = formatDisplayValue(field, users);

  // Read-only display for non-editable fields
  if (!field.isEditable) {
    return (
      <div style={readonlyStyle}>
        {displayValue}
      </div>
    );
  }

  // Read-only click-to-edit display
  if (!isEditing) {
    return (
      <div
        onClick={() => onStartEdit(field.fieldId, field.value || '')}
        style={{
          padding: '8px 10px',
          border: '1px solid #EAECF0',
          borderRadius: 6,
          fontSize: 13,
          cursor: 'pointer',
          background: field.value ? '#F9FAFB' : '#fff',
          color: field.value ? '#344054' : '#98A2B3',
          minHeight: '38px',
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 6,
        }}
      >
        {displayValue || 'Click to edit'}
      </div>
    );
  }

  // Editing state - render appropriate input based on field type
  if (field.fieldKey === 'PARENT') {
    const activityId = field.settings?.activityId as string | undefined;
    const selected: ActivitySelectorItem | null =
      field.value && typeof field.value === 'object'
        ? (field.value as ActivitySelectorItem)
        : null;

    if (!activityId) {
      return <div style={readonlyStyle}>{selected ? `${selected.key} — ${selected.summary}` : '—'}</div>;
    }

    return (
      <ActivitySelector
        activityId={activityId}
        value={selected}
        onChange={(next) => {
          onChange(next);
          onCommit(next);
        }}
        placeholder="No parent"
        allowClear
      />
    );
  }

  switch (field.fieldType) {
    case 'TEXT':
    case 'URL':
      return (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => onCommit(value)}
          onKeyDown={(e) => onKeyDown(e, value)}
          style={inputStyle}
          autoFocus
          placeholder={`Enter ${field.fieldName.toLowerCase()}`}
        />
      );

    case 'TEXTAREA':
    case 'MARKDOWN':
      return (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => onCommit(value)}
          onKeyDown={(e) => onKeyDown(e, value)}
          style={textareaStyle}
          rows={4}
          placeholder={`Enter ${field.fieldName.toLowerCase()}`}
        />
      );

    case 'NUMBER':
      return (
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => onCommit(value)}
          onKeyDown={(e) => onKeyDown(e, value)}
          style={inputStyle}
          step={(field.settings && field.settings.allowDecimal) ? '0.01' : '1'}
          autoFocus
          placeholder={`Enter ${field.fieldName.toLowerCase()}`}
        />
      );

    case 'TOGGLE':
      return (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '8px 12px' }}>
          <input
            type="checkbox"
            checked={value === true || value === 'true'}
            onChange={(e) => {
              onChange(e.target.checked);
              onCommit(e.target.checked);
            }}
            onKeyDown={(e) => onKeyDown(e, value)}
            style={{ cursor: 'pointer' }}
          />
          <span style={{ fontSize: 14, color: '#344054' }}>
            {field.fieldName} {field.required && <span style={{ color: '#B42318' }}>*</span>}
          </span>
        </label>
      );

    case 'DATE':
      return (
        <input
          type="date"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            onCommit(e.target.value);
          }}
          onKeyDown={(e) => onKeyDown(e, value)}
          style={inputStyle}
          autoFocus
        />
      );

    case 'DATETIME':
      return (
        <input
          type="datetime-local"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            onCommit(e.target.value);
          }}
          onKeyDown={(e) => onKeyDown(e, value)}
          style={inputStyle}
          autoFocus
        />
      );

    case 'SINGLE_SELECT':
      return (
        <select
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            onCommit(e.target.value);
          }}
          style={selectStyle}
          autoFocus
        >
          <option value="">Select {field.fieldName}</option>
          {(field.options || []).map(option => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      );

    case 'MULTI_SELECT':
      const multiValue = Array.isArray(value) ? value : (value ? [value].filter(Boolean) : []);
      return (
        <div>
          <select
            multiple
            value={multiValue}
            onChange={(e) => {
              const selected = Array.from(e.target.selectedOptions, option => option.value);
              onChange(selected);
              onCommit(selected);
            }}
            style={{ ...selectStyle, height: 100 }}
          >
            {(field.options || []).map(option => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          <div style={{ fontSize: 11, color: '#667085', marginTop: 4 }}>
            Hold Ctrl/Cmd to select multiple
          </div>
        </div>
      );

    case 'USER_SINGLE':
      return (
        <UserSelector
          users={users || []}
          value={typeof value === 'string' ? value : null}
          onChange={(nextValue) => {
            const normalized = typeof nextValue === 'string' ? nextValue : '';
            onChange(normalized);
            onCommit(normalized);
          }}
          placeholder="Select user"
        />
      );

    case 'USER_MULTI':
      const userMultiValue = Array.isArray(value) ? value : (value ? [value].filter(Boolean) : []);
      return (
        <UserSelector
          users={users || []}
          value={userMultiValue}
          onChange={(nextValue) => {
            const normalized = Array.isArray(nextValue) ? nextValue : [];
            onChange(normalized);
            onCommit(normalized);
          }}
          placeholder="Select one or more users"
          multiple
        />
      );

    default:
      return (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => onCommit(value)}
          onKeyDown={(e) => onKeyDown(e, value)}
          style={inputStyle}
          autoFocus
          placeholder={`Enter ${field.fieldName.toLowerCase()}`}
        />
      );
  }
}

function formatDisplayValue(
  field: Field,
  users: Array<{ id: string; email: string; fullName?: string }>,
) {
  if (field.value === null || field.value === undefined || field.value === '') {
    return '—';
  }

  if (field.fieldKey === 'PARENT') {
    const v = field.value;
    if (v && typeof v === 'object' && 'key' in v && 'summary' in v) {
      const p = v as any;
      return `${p.key} — ${p.summary}`;
    }
    return '—';
  }

  if (field.fieldType === 'SINGLE_SELECT') {
    return field.options?.find((option) => option.id === field.value)?.label || String(field.value);
  }

  if (field.fieldType === 'MULTI_SELECT') {
    const values = Array.isArray(field.value) ? field.value : [field.value];
    const labels = values.map(
      (value) => field.options?.find((option) => option.id === value)?.label || String(value),
    );
    return <ChipList values={labels} />;
  }

  if (field.fieldType === 'USER_SINGLE') {
    const user = users.find((item) => item.id === field.value);
    return user?.fullName || user?.email || String(field.value);
  }

  if (field.fieldType === 'USER_MULTI') {
    const values = Array.isArray(field.value) ? field.value : [field.value];
    const labels = values.map((value) => {
      const user = users.find((item) => item.id === value);
      return user?.fullName || user?.email || String(value);
    });
    return <ChipList values={labels} />;
  }

  if (field.fieldType === 'TOGGLE') {
    return field.value === true || field.value === 'true' ? 'Yes' : 'No';
  }

  return String(field.value);
}

function ChipList({ values }: { values: string[] }) {
  if (values.length === 0) return <>—</>;

  return (
    <>
      {values.map((value) => (
        <span key={value} style={chipStyle}>
          {value}
        </span>
      ))}
    </>
  );
}

const readonlyStyle: React.CSSProperties = {
  padding: '8px 10px',
  minHeight: 38,
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 6,
  fontSize: 13,
  color: '#344054',
};

const chipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '3px 8px',
  borderRadius: 999,
  background: '#F2F4F7',
  color: '#344054',
  fontSize: 12,
  fontWeight: 500,
};

