import { useState } from 'react';
import { X } from 'lucide-react';
import StatusSelector from '../../../shared/components/StatusSelector';

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';
  color?: string;
  defaultDescription: string;
  createdAt: string;
  _count?: { nodes: number };
};

const STATUS_COLORS = {
  gray: { background: '#F5F5F5', text: '#666666' },
  blue: { background: '#DAE8FC', text: '#6C8EBF' },
  red: { background: '#FEE4E2', text: '#B42318' },
  purple: { background: '#E9D7FE', text: '#6D28D9' },
  green: { background: '#D5E8D4', text: '#82B366' },
};

export interface StatusFormModalProps {
  editingStatus: ActivityStatus | null;
  name: string;
  category: 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';
  color: string;
  defaultDescription: string;
  error: string;
  duplicateError: string;
  submitting: boolean;
  editStatusFlows: Array<{ id: string; name: string; version: number }>;
  statuses: ActivityStatus[];
  onNameChange: (name: string) => void;
  onCategoryChange: (cat: 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE') => void;
  onColorChange: (color: string) => void;
  onDescriptionChange: (desc: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export default function StatusFormModal({
  editingStatus,
  name,
  category,
  color,
  defaultDescription,
  error,
  duplicateError,
  submitting,
  editStatusFlows,
  statuses,
  onNameChange,
  onCategoryChange,
  onColorChange,
  onDescriptionChange,
  onSubmit,
  onClose,
}: StatusFormModalProps) {
  const checkDuplicate = (statusName: string) => {
    if (!statusName.trim()) return;
    const generatedKey = statusName.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const duplicate = statuses.find(s =>
      s.key === generatedKey && (!editingStatus || s.id !== editingStatus.id)
    );
    // We don't set state here — parent handles it via onNameChange
  };

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>
            {editingStatus ? 'Edit Status' : 'Create Status'}
          </h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={onSubmit} style={{ display: 'grid', gap: 16 }}>
          {error && <div style={errorStyle}>{error}</div>}

          <div>
            <label style={labelStyle}>Status Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="e.g., In Review"
              style={{ ...inputStyle, borderColor: duplicateError ? '#FDA29B' : '#EAECF0' }}
              required
            />
            <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
              Key will be auto-generated: {name ? name.toUpperCase().replace(/[^A-Z0-9]+/g, '_') : '-'}
            </div>
            {duplicateError && (
              <div style={{ fontSize: 12, color: '#B42318', marginTop: 4 }}>{duplicateError}</div>
            )}
          </div>

          <div>
            <label style={labelStyle}>Status Category *</label>
            <StatusSelector
              currentStatusId={category}
              allStatuses={[
                { id: 'TODO', name: 'To Do', category: 'TODO', color: 'gray' },
                { id: 'IN_PROGRESS', name: 'In Progress', category: 'IN_PROGRESS', color: 'blue' },
                { id: 'BLOCKED', name: 'Blocked', category: 'BLOCKED', color: 'red' },
                { id: 'WAITING', name: 'Waiting', category: 'WAITING', color: 'purple' },
                { id: 'DONE', name: 'Done', category: 'DONE', color: 'green' },
              ]}
              validNextStatuses={[
                { id: 'TODO', name: 'To Do', category: 'TODO', color: 'gray' },
                { id: 'IN_PROGRESS', name: 'In Progress', category: 'IN_PROGRESS', color: 'blue' },
                { id: 'BLOCKED', name: 'Blocked', category: 'BLOCKED', color: 'red' },
                { id: 'WAITING', name: 'Waiting', category: 'WAITING', color: 'purple' },
                { id: 'DONE', name: 'Done', category: 'DONE', color: 'green' },
              ]}
              onChange={(nextCategory) => {
                const newCategory = nextCategory as 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';
                onCategoryChange(newCategory);
                if (newCategory === 'TODO') onColorChange('gray');
                else if (newCategory === 'IN_PROGRESS') onColorChange('blue');
                else if (newCategory === 'BLOCKED') onColorChange('red');
                else if (newCategory === 'WAITING') onColorChange('purple');
                else if (newCategory === 'DONE') onColorChange('green');
              }}
            />
            <div style={{ fontSize: 12, color: '#667085', marginTop: 6 }}>
              Color is auto-assigned from the selected category.
            </div>
          </div>

          <div>
            <label style={labelStyle}>Default Description</label>
            <textarea
              value={defaultDescription}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder="Describe when this status should be used..."
              style={textareaStyle}
              rows={3}
              maxLength={1000}
            />
            <div style={{ fontSize: 12, color: '#667085', marginTop: 4, textAlign: 'right' }}>
              {defaultDescription.length}/1000 characters
            </div>
          </div>

          {editingStatus && (
            <div style={{ padding: 12, background: '#F9FAFB', border: '1px solid #EAECF0', borderRadius: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#344054', marginBottom: 8 }}>
                Usage in Activity Flows
              </div>
              {editStatusFlows.length > 0 ? (
                <div>
                  <div style={{ fontSize: 12, color: '#667085', marginBottom: 8 }}>
                    This status is used in {editStatusFlows.length} flow{editStatusFlows.length !== 1 ? 's' : ''}:
                  </div>
                  <div style={{ maxHeight: 120, overflowY: 'auto' }}>
                    {editStatusFlows.map((flow) => (
                      <div key={flow.id} style={{ marginBottom: 6 }}>
                        <a
                          href={`/settings/activity-flows/${flow.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: '#3B82F6', textDecoration: 'none', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
                        >
                          • {flow.name} v{flow.version}
                          <span style={{ fontSize: 10, color: '#667085' }}>↗</span>
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 12, color: '#667085' }}>
                  This status is not in use by any activity flows.
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" onClick={onClose} style={cancelBtnStyle} disabled={submitting}>Cancel</button>
            <button
              type="submit"
              style={{ ...submitBtnStyle, opacity: (submitting || duplicateError) ? 0.5 : 1, cursor: (submitting || duplicateError) ? 'not-allowed' : 'pointer' }}
              disabled={submitting || !!duplicateError}
            >
              {submitting ? 'Saving...' : editingStatus ? 'Update Status' : 'Create Status'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 };
const modalStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', borderRadius: 12, padding: 24, width: '90%', maxWidth: 500, boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)' };
const headerStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 };
const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085' };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 6, color: '#344054' };
const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, outline: 'none' };
const textareaStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit', resize: 'vertical' };
const cancelBtnStyle: React.CSSProperties = { padding: '10px 20px', border: '1px solid #EAECF0', borderRadius: 8, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const submitBtnStyle: React.CSSProperties = { padding: '10px 20px', border: 'none', borderRadius: 8, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const errorStyle: React.CSSProperties = { background: '#FEF3F2', color: '#B42318', padding: '10px 12px', borderRadius: 8, fontSize: 13 };
