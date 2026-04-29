import { useState } from 'react';
import { X } from 'lucide-react';

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: 'TODO' | 'IN_PROGRESS' | 'DONE';
  color?: string;
  defaultDescription: string;
  createdAt: string;
  _count?: { nodes: number };
};

const STATUS_COLORS = {
  gray: { background: '#F5F5F5', text: '#666666' },
  blue: { background: '#DAE8FC', text: '#6C8EBF' },
  green: { background: '#D5E8D4', text: '#82B366' },
};

export interface StatusFormModalProps {
  editingStatus: ActivityStatus | null;
  name: string;
  category: 'TODO' | 'IN_PROGRESS' | 'DONE';
  color: string;
  defaultDescription: string;
  error: string;
  duplicateError: string;
  submitting: boolean;
  editStatusFlows: Array<{ id: string; name: string; version: number }>;
  statuses: ActivityStatus[];
  onNameChange: (name: string) => void;
  onCategoryChange: (cat: 'TODO' | 'IN_PROGRESS' | 'DONE') => void;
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
            <div style={{ display: 'flex', gap: 12 }}>
              {[
                { value: 'TODO', label: 'To Do', colorKey: 'gray' },
                { value: 'IN_PROGRESS', label: 'In Progress', colorKey: 'blue' },
                { value: 'DONE', label: 'Done', colorKey: 'green' },
              ].map((cat) => {
                const colorDef = STATUS_COLORS[cat.colorKey as keyof typeof STATUS_COLORS];
                return (
                  <label key={cat.value} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="radio"
                      name="category"
                      value={cat.value}
                      checked={category === cat.value}
                      onChange={(e) => {
                        const newCategory = e.target.value as 'TODO' | 'IN_PROGRESS' | 'DONE';
                        onCategoryChange(newCategory);
                        if (newCategory === 'TODO') onColorChange('gray');
                        else if (newCategory === 'IN_PROGRESS') onColorChange('blue');
                        else if (newCategory === 'DONE') onColorChange('green');
                      }}
                      style={{ cursor: 'pointer' }}
                    />
                    <div
                      style={{
                        width: 90,
                        height: 36,
                        borderRadius: 6,
                        background: colorDef.background,
                        color: colorDef.text,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 13,
                        fontWeight: 500,
                        border: category === cat.value ? `2px solid ${colorDef.text}` : '2px solid transparent',
                      }}
                    >
                      {cat.label}
                    </div>
                  </label>
                );
              })}
            </div>
            <div style={{ fontSize: 12, color: '#667085', marginTop: 6 }}>
              Color is auto-assigned: To Do (gray), In Progress (blue), Done (green)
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
const modalStyle: React.CSSProperties = { background: '#fff', borderRadius: 12, padding: 24, width: '90%', maxWidth: 500, boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)' };
const headerStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 };
const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085' };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 6, color: '#344054' };
const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, outline: 'none' };
const textareaStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit', resize: 'vertical' };
const cancelBtnStyle: React.CSSProperties = { padding: '10px 20px', border: '1px solid #EAECF0', borderRadius: 8, background: '#fff', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const submitBtnStyle: React.CSSProperties = { padding: '10px 20px', border: 'none', borderRadius: 8, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const errorStyle: React.CSSProperties = { background: '#FEF3F2', color: '#B42318', padding: '10px 12px', borderRadius: 8, fontSize: 13 };
