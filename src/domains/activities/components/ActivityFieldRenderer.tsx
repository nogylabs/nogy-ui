import SlaIndicator, { type SlaClock } from '../../../shared/components/SlaIndicator';
import React from 'react';
import UserSelector from '../../../shared/components/UserSelector';
import ActivitySelector, { ActivitySelectorItem } from '../../../shared/components/ActivitySelector';
import PriorityOptionSelector from '../../../shared/components/PriorityOptionSelector';
import PriorityOptionLabel from '../../../shared/components/PriorityOptionLabel';
import ColoredOptionSelector from '../../../shared/components/ColoredOptionSelector';
import LabelsSelector from '../../../shared/components/LabelsSelector';
import CatalogueFieldSelector from '../../catalogue/components/CatalogueFieldSelector';
import SprintFieldSelector, {
  type SprintFieldChangePayload,
  type SprintFieldValue,
} from './SprintFieldSelector';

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
  readOnly?: boolean;
}

const inputStyle: React.CSSProperties = { 
  width: '100%', 
  padding: '8px 12px', 
  border: '1px solid #EAECF0', 
  borderRadius: 6, 
  fontSize: 14, 
  outline: 'none' 
};

const dateInputStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 38,
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 13,
  fontFamily: 'inherit',
  outline: 'none',
  boxSizing: 'border-box',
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
  background: 'var(--ng-surface-panel, #fff)' 
};

export default function ActivityFieldRenderer({
  field,
  editingField,
  editValue,
  users,
  onChange,
  onCommit,
  onKeyDown,
  onStartEdit,
  readOnly = false,
}: ActivityFieldRendererProps) {
  if (field.fieldType === 'SLA') {
    return <SlaIndicator clock={field.value as SlaClock} />;
  }
  const fieldEditable = field.isEditable && !readOnly;
  const isEditing = editingField === field.fieldId;
  const value = editValue !== null ? editValue : field.value || '';
  const displayValue = formatDisplayValue(field, users);

  const catalogueKey =
    field.fieldKey === 'FIX_VERSION' ? 'VERSION' : field.fieldKey;
  if (
    catalogueKey === 'PRODUCT' ||
    catalogueKey === 'SERVICE' ||
    catalogueKey === 'COMPONENT' ||
    catalogueKey === 'VERSION' ||
    field.settings?.catalogueField
  ) {
    const workspaceId = String(field.settings?.workspaceId || '');
    const source =
      catalogueKey === 'PRODUCT'
        ? 'product'
        : catalogueKey === 'SERVICE'
          ? 'service'
          : catalogueKey === 'COMPONENT'
            ? 'component'
            : 'productVersion';
    const raw = isEditing ? value : field.value;
    const ids = Array.isArray(raw) ? raw.map(String) : [];
    return (
      <CatalogueFieldSelector
        workspaceId={workspaceId}
        source={source}
        value={ids}
        disabled={!fieldEditable || !workspaceId}
        onChange={(next) => {
          onChange(next);
          onCommit(next);
        }}
      />
    );
  }

  if (field.fieldKey === 'SPRINT') {
    const sprintValue =
      field.value && typeof field.value === 'object' && 'memberships' in field.value
        ? (field.value as SprintFieldValue)
        : null;
    return (
      <SprintFieldSelector
        value={sprintValue}
        disabled={!fieldEditable}
        onChange={(payload: SprintFieldChangePayload) => {
          onChange(payload);
          onCommit(payload);
        }}
      />
    );
  }

  if (
    field.fieldType === 'SINGLE_SELECT' &&
    (field.uiHint === 'COLOR_DROPDOWN' || field.fieldKey === 'ENVIRONMENT')
  ) {
    const optionId = typeof (isEditing ? value : field.value) === 'string' ? (isEditing ? value : field.value) : null;
    return (
      <ColoredOptionSelector
        value={optionId}
        options={(field.options || []).map((option) => ({
          id: option.id,
          label: option.label,
          color: option.color,
        }))}
        disabled={!fieldEditable}
        placeholder={`Select ${field.fieldName.toLowerCase()}`}
        onChange={(id) => {
          onChange(id);
          onCommit(id);
        }}
      />
    );
  }

  if (field.fieldKey === 'PRIORITY' && (field.fieldType === 'PRIORITY' || field.fieldType === 'SINGLE_SELECT')) {
    const optionId = typeof (isEditing ? value : field.value) === 'string' ? (isEditing ? value : field.value) : null;
    return (
      <PriorityOptionSelector
        value={optionId}
        options={(field.options || []).map((option) => ({
          id: option.id,
          label: option.label,
          color: option.color,
        }))}
        disabled={!fieldEditable}
        onChange={(id) => {
          onChange(id);
          onCommit(id);
        }}
      />
    );
  }

  if (field.fieldKey === 'LABELS') {
    const labels = normalizeLabelsValue(isEditing ? value : field.value);
    return (
      <LabelsSelector
        value={labels}
        suggestions={(field.options || []).map((option) => ({
          id: option.id,
          label: option.label,
          color: option.color,
        }))}
        disabled={!fieldEditable}
        onChange={(next) => {
          onChange(next);
          onCommit(next);
        }}
      />
    );
  }

  if (field.uiHint === 'TAGS') {
    const options = field.options || [];
    const selectedIds = optionIdsFromMultiSelectValue(isEditing ? value : field.value, options);
    const labels = options.length
      ? selectedIds.map((id) => options.find((option) => option.id === id)?.label || id)
      : normalizeLabelsValue(isEditing ? value : field.value);
    return (
      <LabelsSelector
        value={labels}
        suggestions={options.map((option) => ({
          id: option.id,
          label: option.label,
          color: option.color,
        }))}
        disabled={!fieldEditable}
        onChange={(next) => {
          const committed = options.length ? labelsToOptionIds(next, options) : next;
          onChange(committed);
          onCommit(committed);
        }}
      />
    );
  }

  // Read-only display for non-editable fields
  if (!fieldEditable) {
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
        workspaceId={(field.settings?.workspaceId as string | undefined) || null}
        openSelectedOnClick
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
          style={dateInputStyle}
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
          style={dateInputStyle}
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
      const multiValue = optionIdsFromMultiSelectValue(value, field.options || []);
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
  if (field.fieldKey === 'SPRINT') {
    const sprintValue =
      field.value && typeof field.value === 'object' && 'memberships' in field.value
        ? (field.value as SprintFieldValue)
        : null;
    const names = sprintValue?.memberships?.map((m) => m.sprintName).filter(Boolean) ?? [];
    return names.length > 0 ? names.join(', ') : '—';
  }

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
    const option = field.options?.find((opt) => opt.id === field.value);
    if (option) {
      return <PriorityOptionLabel label={option.label} color={option.color} size={16} />;
    }
    return String(field.value);
  }

  if (field.fieldType === 'MULTI_SELECT') {
    const options = field.options || [];
    const values = optionIdsFromMultiSelectValue(field.value, options);
    const labels = values.map(
      (value) =>
        options.find((option) => option.id === value || option.label === value)?.label || String(value),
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

function normalizeLabelsValue(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (typeof raw === 'string' && raw.trim()) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
      } catch {
        // Fall through to comma splitting for ordinary label strings.
      }
    }
    return trimmed.split(',').map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

function flattenMultiSelectTokens(raw: unknown): string[] {
  if (raw == null || raw === '') return [];
  if (Array.isArray(raw)) return raw.flatMap((item) => flattenMultiSelectTokens(item));
  if (typeof raw !== 'string') return [String(raw)];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[') || (trimmed.startsWith('"') && trimmed.endsWith('"'))) {
    try {
      return flattenMultiSelectTokens(JSON.parse(trimmed));
    } catch {
      // Keep the raw token so option matching can still recover labels or ids.
    }
  }
  return [trimmed];
}

function matchOptionId(
  token: string,
  options: Array<{ id: string; label: string }>,
): string | null {
  const cleaned = token.trim().replace(/^"+|"+$/g, '');
  const match = options.find(
    (option) =>
      option.id === token ||
      option.id === cleaned ||
      option.label.toLowerCase() === cleaned.toLowerCase(),
  );
  return match?.id ?? null;
}

function optionIdsFromMultiSelectValue(
  raw: unknown,
  options: Array<{ id: string; label: string }>,
): string[] {
  if (!options.length) return flattenMultiSelectTokens(raw);
  const ids: string[] = [];
  const add = (id: string | null) => {
    if (id && !ids.includes(id)) ids.push(id);
  };
  for (const token of flattenMultiSelectTokens(raw)) {
    add(matchOptionId(token, options));
    for (const part of token.split(/[\[\]",\\]+/)) add(matchOptionId(part, options));
  }
  const haystack = typeof raw === 'string' ? raw.toLowerCase() : JSON.stringify(raw ?? '').toLowerCase();
  for (const option of options) {
    if (haystack.includes(option.id.toLowerCase()) || haystack.includes(option.label.toLowerCase())) {
      add(option.id);
    }
  }
  return ids.length > 0 ? ids : flattenMultiSelectTokens(raw);
}

function labelsToOptionIds(
  labels: string[],
  options: Array<{ id: string; label: string }>,
): string[] {
  const ids: string[] = [];
  for (const label of labels) {
    const id = matchOptionId(label, options);
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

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

