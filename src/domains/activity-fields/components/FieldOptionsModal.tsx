import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { FieldDefinition } from './FieldFormModal';
import FeedbackModal, { type FeedbackModalVariant } from '../../../shared/components/FeedbackModal';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { showToast } from '../../../shared/components/toast';

const base = (window as any)._env_?.REACT_APP_API_BASE_URL;

function fieldOptionsBasePath(fieldId: string) {
  return `${base}/api/workspace-settings/field-options/${fieldId}/options`;
}

export interface FieldOptionsModalProps {
  field: FieldDefinition;
  onClose: () => void;
}

export default function FieldOptionsModal({ field, onClose }: FieldOptionsModalProps) {
  const isPriorityField = field.key === 'PRIORITY';

  const [options, setOptions] = useState(field.options || []);
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState('#6C8EBF');
  const [feedback, setFeedback] = useState<{
    variant: FeedbackModalVariant;
    title: string;
    message: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const showFeedback = (variant: FeedbackModalVariant, title: string, message: string) => {
    setFeedback({ variant, title, message });
  };

  const fetchOptions = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(fieldOptionsBasePath(field.id), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || 'Failed to fetch options');
      }
      const data = await response.json();
      setOptions(data);
    } catch (error: any) {
      console.error('Failed to fetch options:', error);
      showFeedback('error', 'Could not load options', error?.message || 'Failed to fetch options');
    }
  };

  const handleAddOption = async () => {
    if (!newLabel.trim()) {
      showFeedback('warning', 'Missing label', 'Enter an option label before adding.');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(fieldOptionsBasePath(field.id), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ label: newLabel.trim(), color: newColor }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || 'Failed to create option');
      }

      setNewLabel('');
      setNewColor('#6C8EBF');
      await fetchOptions();
      showToast({ variant: 'green', message: 'Option added' });
    } catch (error: any) {
      console.error('Failed to create option:', error);
      showFeedback('error', 'Could not add option', error?.message || 'Failed to create option');
    }
  };

  const handleDeleteOption = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/field-options/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || 'Failed to delete option');
      }
      setDeleteTarget(null);
      await fetchOptions();
      showToast({ variant: 'green', message: 'Option removed' });
    } catch (error: any) {
      console.error('Failed to delete option:', error);
      showFeedback('error', 'Could not delete option', error?.message || 'Failed to delete option');
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (!isPriorityField) void fetchOptions();
  }, [field.id, isPriorityField]);

  if (isPriorityField) {
    return (
      <div style={overlayStyle} onClick={onClose}>
        <div style={{ ...modalStyle, maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
          <div style={modalHeaderStyle}>
            <h3 style={{ fontSize: 18, fontWeight: 600 }}>Manage Options - {field.name}</h3>
            <button onClick={onClose} style={closeBtnStyle}>
              <X size={20} />
            </button>
          </div>
          <p style={{ fontSize: 14, color: '#475467', lineHeight: 1.55, marginBottom: 16 }}>
            Priority options (name, color, weight, default) are managed on the{' '}
            <strong>Default field settings</strong> page — not as generic field options.
          </p>
          <a
            href="/settings/activity-fields/default"
            style={{ color: '#026AA2', fontWeight: 600, fontSize: 14 }}
            onClick={(e) => {
              e.preventDefault();
              onClose();
              window.location.href = '/settings/activity-fields/default';
            }}
          >
            Open Default field settings →
          </a>
        </div>
      </div>
    );
  }

  return (
    <>
      <FeedbackModal
        open={Boolean(feedback)}
        variant={feedback?.variant}
        title={feedback?.title ?? ''}
        message={feedback?.message ?? ''}
        onClose={() => setFeedback(null)}
      />
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete option"
        message={
          deleteTarget ? (
            <>
              Remove <strong>{deleteTarget.label}</strong> from this field?
            </>
          ) : null
        }
        itemLabel={deleteTarget?.label ?? ''}
        requireTypedConfirm={false}
        confirmButtonLabel="Delete"
        loading={deleting}
        onConfirm={() => void handleDeleteOption()}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
      <div style={overlayStyle} onClick={onClose}>
        <div style={{ ...modalStyle, maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
          <div style={modalHeaderStyle}>
            <h3 style={{ fontSize: 18, fontWeight: 600 }}>Manage Options - {field.name}</h3>
            <button onClick={onClose} style={closeBtnStyle}>
              <X size={20} />
            </button>
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Add Option</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Option label"
                style={{ ...inputStyle, flex: 1 }}
                onKeyDown={(e) => e.key === 'Enter' && void handleAddOption()}
              />
              <input
                type="color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                style={{ width: 50, height: 38, border: '1px solid #EAECF0', borderRadius: 6 }}
              />
              <button type="button" onClick={() => void handleAddOption()} style={saveBtnStyle}>
                <Plus size={16} />
              </button>
            </div>
          </div>

          <div style={{ maxHeight: 300, overflowY: 'auto' }}>
            {options.map((option) => (
              <div
                key={option.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 12,
                  border: '1px solid #EAECF0',
                  borderRadius: 6,
                  marginBottom: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 4,
                      background: option.color || '#6C8EBF',
                    }}
                  />
                  <span style={{ fontSize: 14, fontWeight: 500 }}>{option.label}</span>
                  <code
                    style={{
                      fontSize: 11,
                      color: '#667085',
                      background: '#F9FAFB',
                      padding: '2px 6px',
                      borderRadius: 3,
                    }}
                  >
                    {option.key}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ id: option.id, label: option.label })}
                  style={deleteIconBtnStyle}
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}

            {options.length === 0 && (
              <div style={{ textAlign: 'center', padding: 24, color: '#667085', fontSize: 13 }}>
                No options yet. Add your first option above.
              </div>
            )}
          </div>

          <div style={{ marginTop: 16, textAlign: 'right' }}>
            <button type="button" onClick={onClose} style={cancelBtnStyle}>
              Close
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
  width: '90%',
  maxWidth: 600,
  maxHeight: '90vh',
  overflowY: 'auto',
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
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
const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 14,
  fontWeight: 500,
  color: '#344054',
  marginBottom: 6,
};
const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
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
const deleteIconBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 6,
  color: '#B42318',
  display: 'flex',
  alignItems: 'center',
  borderRadius: 6,
};
