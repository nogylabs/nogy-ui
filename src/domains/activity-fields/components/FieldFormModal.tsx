import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import FeedbackModal, { type FeedbackModalVariant } from '../../../shared/components/FeedbackModal';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import { hintChoicesForField, supportedHintsForType } from '../fieldPresentationRegistry';
import FieldPresentationPreview from './FieldPresentationPreview';

const base = (window as any)._env_?.REACT_APP_API_BASE_URL;

export type FieldDefinition = {
  id: string;
  key: string;
  name: string;
  type: string;
  uiHint: string;
  isSystem: boolean;
  isEditable: boolean;
  settings: any;
  options?: Array<{
    id: string;
    key: string;
    label: string;
    color?: string;
    orderIndex: number;
  }>;
  _count?: { values: number };
  updatedAt: string;
};

export interface FieldFormModalProps {
  field: FieldDefinition | null;
  onClose: () => void;
  onSave: () => void;
}

// Escape is left to nested preview selectors so closing a menu does not dismiss the modal.
export default function FieldFormModal({ field, onClose, onSave }: FieldFormModalProps) {
  const isEdit = !!field;
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const [name, setName] = useState(field?.name || '');
  const [key, setKey] = useState(field?.key || '');
  const [type, setType] = useState(field?.type || 'TEXT');
  const [uiHint, setUiHint] = useState(field?.uiHint || 'INPUT');
  const [maxLength, setMaxLength] = useState((field?.settings?.maxLength || 255).toString());
  const [allowDecimal, setAllowDecimal] = useState(field?.settings?.allowDecimal || false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    variant: FeedbackModalVariant;
    title: string;
    message: string;
  } | null>(null);

  const showFeedback = (variant: FeedbackModalVariant, title: string, message: string) => {
    setFeedback({ variant, title, message });
  };

  useEffect(() => {
    if (!isEdit && name) {
      const sanitized = name.toUpperCase().replace(/[^A-Z0-9]/g, '_');
      setKey(`CF_${sanitized}`);
    }
  }, [name, isEdit]);

  useEffect(() => {
    const validHints = hintChoicesForField(type, uiHint, isEdit);
    const isCurrentHintValid = validHints.some((hint) => hint.value === uiHint);
    if (!isCurrentHintValid) {
      setUiHint(supportedHintsForType(type)[0]?.value || 'INPUT');
    }
  }, [type, isEdit]);

  const handleSave = async () => {
    if (!name.trim()) {
      showFeedback('warning', 'Missing field name', 'Please enter a field name.');
      return;
    }
    if (!key.trim()) {
      showFeedback('warning', 'Missing field key', 'Please enter a field key.');
      return;
    }
    if (!key.startsWith('CF_')) {
      showFeedback('warning', 'Invalid field key', 'Custom field keys must start with CF_.');
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const settings: any = {};
      if (type === 'TEXT' || type === 'TEXTAREA') settings.maxLength = parseInt(maxLength) || 255;
      if (type === 'NUMBER') settings.allowDecimal = allowDecimal;

      const payload = { name: name.trim(), key: key.trim(), type, uiHint, settings };
      const url = isEdit ? `${base}/api/workspace-settings/fields/${field.id}` : `${base}/api/workspace-settings/fields`;
      const method = isEdit ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to save field');
      }

      onSave();
    } catch (error: any) {
      console.error('Failed to save field:', error);
      showFeedback('error', 'Could not save field', error?.message || 'Failed to save field');
    } finally {
      setSaving(false);
    }
  };

  const hintChoices = hintChoicesForField(type, uiHint, isEdit);

  return (
    <>
      <FeedbackModal
        open={Boolean(feedback)}
        variant={feedback?.variant}
        title={feedback?.title ?? ''}
        message={feedback?.message ?? ''}
        onClose={() => setFeedback(null)}
      />
      <div style={overlayStyle} onClick={onClose}>
        <div
          style={{
            ...modalStyle,
            ...(isMobileShell ? mobileModalStyle : null),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={modalHeaderStyle}>
            <h3 style={{ fontSize: 18, fontWeight: 600 }}>{isEdit ? 'Edit Field' : 'Create Field'}</h3>
            <button onClick={onClose} style={closeBtnStyle}>
              <X size={20} />
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isMobileShell ? '1fr' : 'minmax(0, 3fr) minmax(320px, 2fr)',
              gap: 24,
              alignItems: 'start',
            }}
          >
            <div>
              <div style={{ marginBottom: 16 }}>
                <label style={labelStyle}>Field Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Story Points"
                  style={inputStyle}
                  disabled={isEdit && field.isSystem}
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={labelStyle}>Field Key *</label>
                <input
                  type="text"
                  value={key}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    if (val.startsWith('CF_')) setKey(val);
                  }}
                  placeholder="CF_STORY_POINTS"
                  style={inputStyle}
                  disabled={isEdit && field.isSystem}
                />
                <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>Custom fields must start with CF_</div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: isMobileShell ? '1fr' : '1fr 1fr', gap: 16, marginBottom: 16 }}>
                <div>
                  <label style={labelStyle}>Field Type *</label>
                  <select value={type} onChange={(e) => setType(e.target.value)} style={selectStyle} disabled={isEdit}>
                    <option value="TEXT">Text (short)</option>
                    <option value="TEXTAREA">Text Area (plain)</option>
                    <option value="MARKDOWN">Text Area (Markdown)</option>
                    <option value="NUMBER">Number</option>
                    <option value="TOGGLE">Toggle</option>
                    <option value="DATE">Date</option>
                    <option value="DATETIME">Date Time</option>
                    <option value="SINGLE_SELECT">Single Select</option>
                    <option value="MULTI_SELECT">Multi Select</option>
                    <option value="USER_SINGLE">User Picker (single)</option>
                    <option value="USER_MULTI">User Picker (multi)</option>
                    <option value="URL">URL</option>
                    <option value="SLA">SLA</option>
                  </select>
                  <div style={{ fontSize: 11, color: '#667085', marginTop: 4 }}>
                    {isEdit ? 'Type cannot be changed after creation' : 'Defines what data is stored'}
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>UI Hint *</label>
                  <select value={uiHint} onChange={(e) => setUiHint(e.target.value)} style={selectStyle}>
                    {hintChoices.map((hint) => (
                      <option key={hint.value} value={hint.value}>
                        {hint.label}
                      </option>
                    ))}
                  </select>
                  <div style={{ fontSize: 11, color: '#667085', marginTop: 4 }}>How this field appears in screens</div>
                </div>
              </div>

              {(type === 'TEXT' || type === 'TEXTAREA') && (
                <div style={{ marginBottom: 16 }}>
                  <label style={labelStyle}>Max Length</label>
                  <input
                    type="number"
                    value={maxLength}
                    onChange={(e) => setMaxLength(e.target.value)}
                    placeholder="255"
                    style={inputStyle}
                  />
                </div>
              )}

              {type === 'NUMBER' && (
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <input type="checkbox" checked={allowDecimal} onChange={(e) => setAllowDecimal(e.target.checked)} />
                    <span style={{ fontSize: 14, color: '#344054' }}>Allow Decimal Values</span>
                  </label>
                </div>
              )}
            </div>

            <FieldPresentationPreview
              name={name}
              type={type}
              uiHint={uiHint}
              settings={{ allowDecimal, maxLength: parseInt(maxLength, 10) || 255 }}
              options={field?.options}
            />
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 20 }}>
            <button onClick={onClose} style={cancelBtnStyle}>
              Cancel
            </button>
            <button onClick={handleSave} disabled={saving} style={saveBtnStyle}>
              {saving ? 'Saving...' : isEdit ? 'Update Field' : 'Create Field'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
};
const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: '92%',
  maxWidth: 1000,
  maxHeight: '90vh',
  overflowY: 'auto',
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
};
const mobileModalStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: 'none',
  height: '100%',
  maxHeight: 'none',
  borderRadius: 0,
};
const modalHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 24,
};
const closeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
  display: 'flex',
  alignItems: 'center',
};
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 14, fontWeight: 500, color: '#344054', marginBottom: 6 };
const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
};
const selectStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
  background: 'var(--ng-surface-panel, #fff)',
};
const cancelBtnStyle: React.CSSProperties = {
  padding: '8px 16px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};
const saveBtnStyle: React.CSSProperties = {
  padding: '8px 16px',
  border: 'none',
  borderRadius: 6,
  background: '#111827',
  color: '#fff',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};
