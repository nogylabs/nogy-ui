import { AlertCircle, ChevronDown } from 'lucide-react';
import '../content/public-form.css';

export type PublicField = {
  fieldId: string;
  key: string;
  type: string;
  label: string;
  helpText?: string | null;
  required: boolean;
  options: Array<{ id: string; label: string }>;
};

export default function FormFieldInputs({
  field,
  value,
  onChange,
  error,
}: {
  field: PublicField;
  value: unknown;
  onChange: (value: unknown) => void;
  error?: string;
}) {
  const invalid = Boolean(error);
  const controlClass = `ng-public-form__control${invalid ? ' ng-public-form__control--invalid' : ''}`;
  return (
    <div className="ng-public-form__field" data-invalid={invalid ? 'true' : undefined}>
      <label className="ng-public-form__label" htmlFor={field.fieldId}>
        {field.label}
        {field.required ? <span className="ng-public-form__req"> *</span> : null}
      </label>
      {field.helpText ? <p className="ng-public-form__help">{field.helpText}</p> : null}
      <FieldControl field={field} value={value} onChange={onChange} controlClass={controlClass} />
      {error ? <p className="ng-public-form__error"><AlertCircle size={14} /> {error}</p> : null}
    </div>
  );
}

function FieldControl({
  field,
  value,
  onChange,
  controlClass,
}: {
  field: PublicField;
  value: unknown;
  onChange: (value: unknown) => void;
  controlClass: string;
}) {
  if (field.type === 'TEXTAREA' || field.type === 'MARKDOWN') {
    return (
      <textarea
        id={field.fieldId}
        className={controlClass}
        value={String(value ?? '')}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  if (field.type === 'NUMBER') {
    return (
      <input
        id={field.fieldId}
        className={controlClass}
        type="number"
        value={String(value ?? '')}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  if (field.type === 'DATE') {
    return (
      <input
        id={field.fieldId}
        className={controlClass}
        type="date"
        value={String(value ?? '')}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  if (field.type === 'TOGGLE') {
    return (
      <input
        id={field.fieldId}
        type="checkbox"
        checked={Boolean(value)}
        onChange={(event) => onChange(event.target.checked)}
      />
    );
  }
  if (field.type === 'SINGLE_SELECT') {
    return (
      <div className="ng-public-form__select-wrap">
        <select
          id={field.fieldId}
          className={`${controlClass} ng-public-form__select`}
          value={String(value ?? '')}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Select…</option>
          {field.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
        <ChevronDown className="ng-public-form__chevron" size={16} />
      </div>
    );
  }
  if (field.type === 'MULTI_SELECT') {
    const selected = Array.isArray(value) ? value.map(String) : [];
    return (
      <div id={field.fieldId}>
        {field.options.map((option) => (
          <label key={option.id} className="ng-public-form__choice">
            <input
              type="checkbox"
              checked={selected.includes(option.id)}
              onChange={(event) => {
                onChange(event.target.checked ? [...selected, option.id] : selected.filter((id) => id !== option.id));
              }}
            />
            {option.label}
          </label>
        ))}
      </div>
    );
  }
  return (
    <input
      id={field.fieldId}
      className={controlClass}
      type="text"
      value={String(value ?? '')}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
