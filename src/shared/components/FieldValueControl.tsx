import type { CSSProperties } from 'react';
import ColoredOptionSelector from './ColoredOptionSelector';
import PriorityOptionLabel from './PriorityOptionLabel';
import SearchableMultiSelect from './SearchableMultiSelect';
import SearchableSingleSelect from './SearchableSingleSelect';
import SlaPreviewCycle from './SlaPreviewCycle';
import UrlFieldValue, { UrlFieldInput } from './UrlFieldValue';
import UserSelector from './UserSelector';
import { optionIdsFromMultiSelectValue, optionLabelForId } from '../lib/multiSelectOptionIds';

export type FieldValueOption = {
  id: string;
  label: string;
  color?: string | null;
};

export type FieldValueUser = {
  id: string;
  email: string;
  fullName?: string;
};

type Props = {
  fieldType: string;
  uiHint?: string;
  fieldName: string;
  options?: FieldValueOption[];
  value: unknown;
  required?: boolean;
  disabled?: boolean;
  users?: FieldValueUser[];
  settings?: { allowDecimal?: boolean } | null;
  mode: 'view' | 'edit';
  onChange?: (value: unknown) => void;
  onCommit?: (value: unknown) => void;
};

const inputStyle: CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
};

const textareaStyle: CSSProperties = {
  ...inputStyle,
  fontFamily: 'inherit',
  resize: 'vertical',
};

const viewStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 6,
  fontSize: 13,
  color: '#344054',
};

const chipStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '3px 8px',
  borderRadius: 999,
  background: '#F2F4F7',
  color: '#344054',
  fontSize: 12,
  fontWeight: 500,
};

function asString(value: unknown): string {
  if (value == null) return '';
  return String(value);
}

function asIdArray(value: unknown, options: FieldValueOption[]): string[] {
  return optionIdsFromMultiSelectValue(value, options);
}

export default function FieldValueControl({
  fieldType,
  uiHint,
  fieldName,
  options = [],
  value,
  required = false,
  disabled = false,
  users = [],
  settings,
  mode,
  onChange,
  onCommit,
}: Props) {
  const emit = (next: unknown) => {
    onChange?.(next);
    onCommit?.(next);
  };

  if (mode === 'view') {
    if (value == null || value === '' || (Array.isArray(value) && value.length === 0)) {
      return <div style={{ ...viewStyle, color: '#98A2B3' }}>Click to edit</div>;
    }
    if (fieldType === 'SINGLE_SELECT') {
      const option = options.find((item) => item.id === value);
      if (!option) return <div style={viewStyle}>{String(value)}</div>;
      if (uiHint === 'COLOR_DROPDOWN') {
        return (
          <div style={viewStyle}>
            <PriorityOptionLabel label={option.label} color={option.color} size={16} />
          </div>
        );
      }
      return <div style={viewStyle}>{option.label}</div>;
    }
    if (fieldType === 'MULTI_SELECT') {
      const ids = asIdArray(value, options);
      return (
        <div style={viewStyle}>
          {ids.map((id) => (
            <span key={id} style={chipStyle}>
              {optionLabelForId(id, options)}
            </span>
          ))}
        </div>
      );
    }
    if (fieldType === 'TOGGLE') {
      return <div style={viewStyle}>{value === true || value === 'true' ? 'Yes' : 'No'}</div>;
    }
    if (fieldType === 'USER_SINGLE') {
      const user = users.find((item) => item.id === value);
      return <div style={viewStyle}>{user?.fullName || user?.email || String(value)}</div>;
    }
    if (fieldType === 'USER_MULTI') {
      const ids = Array.isArray(value) ? value.map(String) : [];
      return (
        <div style={viewStyle}>
          {ids.map((id) => {
            const user = users.find((item) => item.id === id);
            return (
              <span key={id} style={chipStyle}>
                {user?.fullName || user?.email || id}
              </span>
            );
          })}
        </div>
      );
    }
    if (fieldType === 'SLA') {
      return <SlaPreviewCycle />;
    }
    if (fieldType === 'URL') {
      return <UrlFieldValue value={asString(value)} canEdit={false} />;
    }
    return <div style={viewStyle}>{asString(value) || '—'}</div>;
  }

  switch (fieldType) {
    case 'URL':
      return (
        <UrlFieldInput
          value={asString(value)}
          disabled={disabled}
          onChange={(next) => onChange?.(next)}
        />
      );
    case 'TEXT':
      return (
        <input
          type="text"
          value={asString(value)}
          disabled={disabled}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder={`Enter ${fieldName.toLowerCase()}`}
          style={inputStyle}
        />
      );
    case 'TEXTAREA':
    case 'MARKDOWN':
      return (
        <textarea
          value={asString(value)}
          disabled={disabled}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder={`Enter ${fieldName.toLowerCase()}`}
          style={textareaStyle}
          rows={3}
        />
      );
    case 'NUMBER':
      return (
        <input
          type="number"
          value={asString(value)}
          disabled={disabled}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder={`Enter ${fieldName.toLowerCase()}`}
          style={inputStyle}
          step={settings?.allowDecimal ? '0.01' : '1'}
        />
      );
    case 'TOGGLE':
      return (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: disabled ? 'not-allowed' : 'pointer' }}>
          <input
            type="checkbox"
            checked={value === true || value === 'true'}
            disabled={disabled}
            onChange={(event) => emit(event.target.checked)}
          />
          <span style={{ fontSize: 14, color: '#344054' }}>{fieldName}</span>
        </label>
      );
    case 'DATE':
      return (
        <input
          type="date"
          value={asString(value)}
          disabled={disabled}
          onChange={(event) => emit(event.target.value)}
          style={inputStyle}
        />
      );
    case 'DATETIME':
      return (
        <input
          type="datetime-local"
          value={asString(value)}
          disabled={disabled}
          onChange={(event) => emit(event.target.value)}
          style={inputStyle}
        />
      );
    case 'SINGLE_SELECT':
      if (uiHint === 'COLOR_DROPDOWN') {
        return (
          <ColoredOptionSelector
            value={typeof value === 'string' ? value : null}
            options={options}
            disabled={disabled}
            placeholder={`Select ${fieldName.toLowerCase()}`}
            onChange={(id) => emit(id)}
          />
        );
      }
      return (
        <SearchableSingleSelect
          options={options.map((option) => ({ id: option.id, label: option.label }))}
          value={typeof value === 'string' && value ? value : null}
          disabled={disabled}
          allowClear={!required}
          placeholder={`Select ${fieldName.toLowerCase()}`}
          onChange={(id) => emit(id || '')}
        />
      );
    case 'MULTI_SELECT':
      return (
        <SearchableMultiSelect
          options={options.map((option) => ({ id: option.id, label: option.label }))}
          value={asIdArray(value, options)}
          disabled={disabled}
          presentation={uiHint === 'TAGS' ? 'tags' : 'dropdown'}
          placeholder={`Select ${fieldName.toLowerCase()}`}
          onChange={(ids) => emit(ids)}
        />
      );
    case 'USER_SINGLE':
      return (
        <UserSelector
          users={users}
          value={typeof value === 'string' ? value : null}
          disabled={disabled}
          onChange={(next) => emit(typeof next === 'string' ? next : '')}
          placeholder="Select user"
        />
      );
    case 'USER_MULTI':
      return (
        <UserSelector
          users={users}
          value={Array.isArray(value) ? value.map(String) : []}
          disabled={disabled}
          onChange={(next) => emit(Array.isArray(next) ? next : [])}
          placeholder="Select one or more users"
          multiple
        />
      );
    case 'SLA':
      return <SlaPreviewCycle />;
    default:
      return (
        <input
          type="text"
          value={asString(value)}
          disabled={disabled}
          onChange={(event) => onChange?.(event.target.value)}
          style={inputStyle}
        />
      );
  }
}
