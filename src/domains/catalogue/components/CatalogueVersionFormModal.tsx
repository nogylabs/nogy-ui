import { useEffect, useState, type CSSProperties } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import type { ProductVersion, ProductVersionInput } from '../api/catalogue.api';

type Props = {
  open: boolean;
  initial?: ProductVersion | null;
  saving?: boolean;
  onClose: () => void;
  onSubmit: (values: ProductVersionInput) => void | Promise<void>;
};

function toDateInput(value: string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function CatalogueVersionFormModal({ open, initial, saving, onClose, onSubmit }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('PLANNED');
  const [startDate, setStartDate] = useState('');
  const [plannedReleaseDate, setPlannedReleaseDate] = useState('');
  const [actualReleaseDate, setActualReleaseDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  useCancelOnEscape(open, () => {
    if (!saving) onClose();
  });

  useEffect(() => {
    if (!open) return;
    setName(initial?.name || '');
    setDescription(initial?.description || '');
    setStatus(initial?.status || 'PLANNED');
    setStartDate(toDateInput(initial?.startDate));
    setPlannedReleaseDate(toDateInput(initial?.plannedReleaseDate));
    setActualReleaseDate(toDateInput(initial?.actualReleaseDate));
    setError(null);
  }, [open, initial]);

  if (!open) return null;

  const isEdit = Boolean(initial?.id);

  return (
    <div style={overlayStyle} role="dialog" aria-modal="true" aria-labelledby="catalogue-version-form-title">
      <div style={panelStyle}>
        <h2 id="catalogue-version-form-title" style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
          {isEdit ? 'Edit version' : 'Add version'}
        </h2>
        <p style={{ margin: '6px 0 16px', color: 'var(--ng-text-muted, #64748b)', fontSize: 13 }}>
          Product versions use status and dates for release planning.
        </p>

        <label style={labelStyle}>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} maxLength={80} autoFocus />
        </label>
        <label style={{ ...labelStyle, marginTop: 12 }}>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ ...inputStyle, minHeight: 64, resize: 'vertical' }}
            maxLength={2000}
          />
        </label>
        <label style={{ ...labelStyle, marginTop: 12 }}>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={inputStyle}>
            <option value="PLANNED">Planned</option>
            <option value="RELEASED">Released</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginTop: 12 }}>
          <label style={labelStyle}>
            Start
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={inputStyle} />
          </label>
          <label style={labelStyle}>
            Planned release
            <input
              type="date"
              value={plannedReleaseDate}
              onChange={(e) => setPlannedReleaseDate(e.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={labelStyle}>
            Actual release
            <input
              type="date"
              value={actualReleaseDate}
              onChange={(e) => setActualReleaseDate(e.target.value)}
              style={inputStyle}
            />
          </label>
        </div>

        {error ? <div style={{ color: '#b91c1c', marginTop: 10, fontSize: 13 }}>{error}</div> : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <ActionButton text="Cancel" color="gray" enabled={!saving} onClick={onClose} />
          <ActionButton
            text={saving ? 'Saving…' : isEdit ? 'Save' : 'Create'}
            color="black"
            enabled={!saving && Boolean(name.trim())}
            onClick={() => {
              void (async () => {
                try {
                  setError(null);
                  await onSubmit({
                    name: name.trim(),
                    description: description.trim(),
                    status,
                    startDate: startDate || null,
                    plannedReleaseDate: plannedReleaseDate || null,
                    actualReleaseDate: actualReleaseDate || null,
                  });
                } catch (e: unknown) {
                  setError(e instanceof Error ? e.message : 'Save failed');
                }
              })();
            }}
          />
        </div>
      </div>
    </div>
  );
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.45)',
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'center',
  zIndex: 1100,
  padding: 'min(48px, 6vh) 16px',
  overflowY: 'auto',
};

const panelStyle: CSSProperties = {
  width: '100%',
  maxWidth: 480,
  background: 'var(--ng-surface, #fff)',
  borderRadius: 12,
  padding: 20,
  boxShadow: '0 20px 40px rgba(15,23,42,0.18)',
  marginBottom: 24,
};

const labelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontSize: 13,
  fontWeight: 500,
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
