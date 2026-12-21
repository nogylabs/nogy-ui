import { useState, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import FilterOptionMultiSelector from '../../../shared/components/FilterOptionMultiSelector';
import IconPickerModal from '../../../shared/components/IconPickerModal';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import { errorMessage } from '../api/management';
import { curatedIcon as requestIcon } from '../../../shared/components/curatedIcons';
import type { Group, RequestType } from './RequestTypeWizard';

type Props = {
  source?: Group;
  types: RequestType[];
  onClose: () => void;
  save: (data: unknown) => Promise<unknown>;
};

export default function RequestGroupSheet({ source, types, onClose, save }: Props) {
  const [name, setName] = useState(source?.name ?? '');
  const [description, setDescription] = useState(source?.description ?? '');
  const [icon, setIcon] = useState(source?.icon ?? 'Folder');
  const [typeIds, setTypeIds] = useState(source ? types.filter((type) => type.groupIds.includes(source.id)).map((type) => type.id) : []);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const Icon = requestIcon(icon);
  const dismiss = () => { if (picking) setPicking(false); else if (!busy) onClose(); };
  useCancelOnEscape(true, dismiss);

  async function persist() {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError('');
    try {
      await save({ id: source?.id, action: 'requestGroup', name: name.trim(), description: description.trim(), icon, typeIds });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={overlay} onClick={dismiss}>
      <aside style={sheet} onClick={(event) => event.stopPropagation()} aria-label={source ? 'Edit group' : 'Create group'}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <button type="button" onClick={() => setPicking(true)} title="Change icon" aria-label="Change icon" style={iconButton}>
              <Icon size={20} />
            </button>
            <div>
              <div style={{ fontSize: 12, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 }}>Request group</div>
              <h2 style={{ margin: '4px 0 0', fontSize: 20 }}>{source ? 'Edit group' : 'Create group'}</h2>
            </div>
          </div>
          <button type="button" style={closeBtn} onClick={dismiss} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <label style={labelStyle}>
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} style={inputStyle} autoFocus maxLength={120} />
        </label>
        <label style={{ ...labelStyle, marginTop: 12 }}>
          Description
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} style={{ ...inputStyle, minHeight: 72, resize: 'vertical' }} maxLength={500} />
        </label>
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Request types</div>
          <FilterOptionMultiSelector
            aria-label="Request types in this group"
            value={typeIds}
            options={types.map((type) => ({ id: type.id, label: type.name, color: type.color }))}
            placeholder="No request types"
            onChange={setTypeIds}
          />
        </div>
        {error ? <p role="alert">{error}</p> : null}
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <ActionButton text="Cancel" enabled={!busy} onClick={dismiss} />
          <ActionButton text={source ? 'Update' : 'Create'} color="black" enabled={!busy && !!name.trim()} onClick={() => void persist()} />
        </div>
        {picking ? <IconPickerModal selectedIcon={icon} onSelect={(value) => { setIcon(value); setPicking(false); }} onClose={() => setPicking(false)} /> : null}
      </aside>
    </div>
  );
}

const overlay: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.35)',
  zIndex: 900,
  display: 'flex',
  justifyContent: 'flex-end',
};
const sheet: CSSProperties = {
  width: 'min(520px, 100%)',
  height: '100%',
  background: 'var(--ng-surface, #fff)',
  boxShadow: '-12px 0 40px rgba(15,23,42,0.18)',
  padding: 24,
  overflowY: 'auto',
  boxSizing: 'border-box',
};
const closeBtn: CSSProperties = {
  border: 'none',
  background: 'none',
  padding: 6,
  borderRadius: 8,
  cursor: 'pointer',
  color: '#64748b',
  display: 'inline-flex',
  alignItems: 'center',
};
const iconButton: CSSProperties = {
  width: 40,
  height: 40,
  borderRadius: 10,
  border: '1px solid var(--ng-border, #e2e8f0)',
  background: '#f8fafc',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};
const labelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontSize: 13,
  fontWeight: 500,
  color: 'var(--ng-text, #0f172a)',
  marginTop: 16,
};
const inputStyle: CSSProperties = {
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 8,
  padding: '8px 10px',
  fontSize: 14,
  fontFamily: 'inherit',
  background: 'var(--ng-input-bg, #fff)',
  color: 'inherit',
};
