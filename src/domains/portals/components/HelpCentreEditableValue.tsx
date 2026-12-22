import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { Edit, Save } from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';

const columnLabelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: 'var(--ng-fg-muted, #667085)',
  textTransform: 'uppercase',
  letterSpacing: '0.02em',
  marginBottom: 8,
};

const cancelTextStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: 'var(--ng-fg-muted, #667085)',
  cursor: 'pointer',
  fontSize: 14,
};

const inputStyle: React.CSSProperties = {
  padding: '8px 12px',
  border: '1px solid var(--ng-border, #EAECF0)',
  borderRadius: 6,
  fontSize: 14,
  color: 'var(--ng-fg, #111827)',
  background: 'var(--ng-surface-panel, #fff)',
  flex: 1,
  maxWidth: 300,
  boxSizing: 'border-box',
};

type Props = {
  label: string;
  description: string;
  display: string;
  isReadOnly: boolean;
  disabled?: boolean;
  editLabel: string;
  children: (draft: { value: string; setValue: (value: string) => void; descriptionId: string; error: string }) => ReactNode;
  initialValue: string;
  onSave: (value: string) => void | Promise<void>;
};

export default function HelpCentreEditableValue({
  label,
  description,
  display,
  isReadOnly,
  disabled = false,
  editLabel,
  children,
  initialValue,
  onSave,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(initialValue);

  const descriptionId = useId();
  const [error, setError] = useState('');

  const start = () => {
    setError('');
    setValue(initialValue);
    setEditing(true);
  };

  return (
    <div style={{ marginBottom: 18 }}>
      <div style={columnLabelStyle}>{label}</div>
      <p id={descriptionId} style={{ overflowWrap: 'anywhere', fontSize: 12, color: 'var(--ng-fg-muted, #667085)', margin: '0 0 8px', lineHeight: 1.45 }}>
        {description}
        {editing && error && <span role="alert" style={{ display: 'block', color: 'var(--ng-danger, #b42318)' }}>{error}</span>}
      </p>
      {editing ? (
        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ minWidth: 0 }}>{children({ value, setValue: (next) => { setError(''); setValue(next); }, descriptionId, error })}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <ActionIconButton
              icon={Save}
              onClick={async () => {
                try {
                  await onSave(value);
                  setEditing(false);
                } catch (reason) {
                  setError(reason instanceof Error ? reason.message : 'Unable to save this value.');
                }
              }}
              title={'Save ' + label.toLowerCase()}
              color="#10B981"
              size={18}
              disabled={disabled}
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setValue(initialValue);
                setEditing(false);
              }}
              style={cancelTextStyle}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: display === 'NONE' ? '#98A2B3' : 'var(--ng-fg, #111827)', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
            {display}
          </span>
          {!isReadOnly ? (
            <ActionIconButton icon={Edit} onClick={start} title={editLabel} disabled={disabled} />
          ) : null}
        </div>
      )}
    </div>
  );
}

export function helpCentreInputStyle(extra?: CSSProperties): CSSProperties {
  return { ...inputStyle, ...extra };
}
