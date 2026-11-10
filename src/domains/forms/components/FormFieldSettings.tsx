import { useEffect, useRef, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Grip, Trash2, X } from 'lucide-react';
import MatrixCheckbox from '../../../shared/components/MatrixCheckbox';
import type { FormFieldDraft } from '../api/forms.api';

export default function FormFieldSettings({
  field,
  onChange,
  onRemove,
}: {
  field: FormFieldDraft;
  onChange: (next: FormFieldDraft) => void;
  onRemove?: () => void;
}) {
  const locked = field.key === 'SUMMARY';
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: field.fieldId });
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [editingDescription, setEditingDescription] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const sourceName = field.sourceName || field.key;

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [menuOpen]);

  return (
    <div
      ref={setNodeRef}
      style={{ ...cardStyle, transform: CSS.Transform.toString(transform), transition }}
    >
      <div style={{ display: 'grid', gridTemplateColumns: onRemove && !locked ? 'auto 1fr auto' : 'auto 1fr', gap: 8 }}>
        <div ref={menuRef} style={{ position: 'relative' }}>
          <button
            type="button"
            aria-label={`More actions for ${field.label || sourceName}`}
            aria-expanded={menuOpen}
            {...attributes}
            {...listeners}
            onClick={() => setMenuOpen((open) => !open)}
            style={gripStyle}
          >
            <Grip size={16} />
          </button>
          {menuOpen && onRemove ? (
            <div style={menuStyle}>
              <button
                type="button"
                onClick={() => { setMenuOpen(false); onRemove(); }}
                style={menuItemStyle}
              >
                <Trash2 size={14} /> Remove
              </button>
            </div>
          ) : null}
        </div>
        <div>
          {editingName ? (
            <input
              autoFocus
              value={field.label}
              aria-label={`Field title for ${sourceName}, edit`}
              onChange={(event) => onChange({ ...field, label: event.target.value })}
              onBlur={() => setEditingName(false)}
              onKeyDown={(event) => { if (event.key === 'Enter') setEditingName(false); }}
              style={inlineInputStyle}
            />
          ) : (
            <button type="button" onClick={() => setEditingName(true)} style={nameButtonStyle} aria-label={`Field title for ${field.label || sourceName}, edit`}>
              <span style={nameStyle}>{field.label || sourceName}</span>
              <span style={metaStyle}> · {sourceName}{field.required ? ' *' : ''}</span>
            </button>
          )}
          {editingDescription ? (
            <input
              autoFocus
              value={field.helpText}
              aria-label="Field description, edit"
              placeholder="Add a description"
              onChange={(event) => onChange({ ...field, helpText: event.target.value })}
              onBlur={() => setEditingDescription(false)}
              onKeyDown={(event) => { if (event.key === 'Enter') setEditingDescription(false); }}
              style={{ ...inlineInputStyle, marginTop: 6, color: '#475467' }}
            />
          ) : (
            <button type="button" onClick={() => setEditingDescription(true)} style={descriptionButtonStyle}>
              {field.helpText || 'Add a description'}
            </button>
          )}
          {field.options.length > 0 ? (
            <div style={{ marginTop: 10 }}>
              {field.options.map((option) => (
                <label key={option.id} style={optionStyle}>
                  <MatrixCheckbox
                    checked={field.optionIds.includes(option.id)}
                    onChange={(checked) => {
                      const optionIds = checked
                        ? [...field.optionIds, option.id]
                        : field.optionIds.filter((id) => id !== option.id);
                      onChange({ ...field, optionIds });
                    }}
                    aria-label={option.label}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          ) : null}
        </div>
        {onRemove && !locked ? (
          <button type="button" aria-label={`Remove ${field.label || sourceName}`} onClick={onRemove} style={removeStyle}>
            <X size={16} />
          </button>
        ) : null}
      </div>
      <div style={footerStyle}>
        <MatrixCheckbox
          checked={field.required}
          disabled={locked}
          onChange={(required) => onChange({ ...field, required })}
          aria-label={`${sourceName} required`}
        />
        <span style={{ fontSize: 13, color: '#344054' }}>Required</span>
      </div>
    </div>
  );
}

const cardStyle: React.CSSProperties = { border: '1px solid #EAECF0', borderRadius: 8, padding: 12, marginBottom: 8, background: 'var(--ng-surface-panel, #fff)' };
const gripStyle: React.CSSProperties = { border: 'none', background: 'transparent', color: '#667085', cursor: 'grab', padding: 4, borderRadius: 6 };
const removeStyle: React.CSSProperties = { border: 'none', background: 'transparent', color: '#667085', cursor: 'pointer', padding: 4, borderRadius: 6, alignSelf: 'start' };
const menuStyle: React.CSSProperties = { position: 'absolute', top: 28, left: 0, zIndex: 2, background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: 8, boxShadow: '0 8px 24px rgba(15,23,42,0.12)', minWidth: 140 };
const menuItemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, width: '100%', border: 'none', background: 'transparent', padding: '8px 12px', cursor: 'pointer', color: '#B42318', fontSize: 13 };
const nameButtonStyle: React.CSSProperties = { border: 'none', background: 'transparent', padding: 0, cursor: 'text', textAlign: 'left' };
const nameStyle: React.CSSProperties = { fontSize: 14, fontWeight: 600, color: '#111827' };
const metaStyle: React.CSSProperties = { fontSize: 13, color: '#667085' };
const descriptionButtonStyle: React.CSSProperties = { display: 'block', marginTop: 4, border: 'none', background: 'transparent', padding: 0, cursor: 'text', color: '#98A2B3', fontSize: 13, textAlign: 'left' };
const inlineInputStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: '1px solid #D0D5DD', borderRadius: 6, padding: '6px 8px', fontSize: 14 };
const optionStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#344054', marginTop: 6 };
const footerStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, paddingTop: 10, borderTop: '1px solid #F2F4F7' };
