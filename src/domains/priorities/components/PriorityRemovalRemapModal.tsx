import { useEffect, useMemo, useState } from 'react';
import PriorityOptionLabel from '../../../shared/components/PriorityOptionLabel';
import PriorityOptionSelector, { type PriorityOption } from '../../../shared/components/PriorityOptionSelector';
import type { PriorityOptionRow } from './PriorityOptionsTable';
import type { PriorityRemovalImpact, PriorityRemap } from '../lib/priority-scheme-save';

type Props = {
  open: boolean;
  removals: PriorityRemovalImpact[];
  targetOptions: PriorityOptionRow[];
  saving?: boolean;
  onConfirm: (remaps: PriorityRemap[]) => void;
  onCancel: () => void;
};

export default function PriorityRemovalRemapModal({
  open,
  removals,
  targetOptions,
  saving = false,
  onConfirm,
  onCancel,
}: Props) {
  const selectorOptions: PriorityOption[] = useMemo(
    () =>
      targetOptions
        .filter((o) => o.id)
        .map((o) => ({ id: o.id!, label: o.name, color: o.color })),
    [targetOptions],
  );

  const defaultTargetId = selectorOptions[0]?.id ?? '';

  const [targetsByRemoval, setTargetsByRemoval] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const next: Record<string, string> = {};
    for (const row of removals) {
      const fallback =
        selectorOptions.find((o) => o.id !== row.id)?.id ?? defaultTargetId;
      next[row.id] = fallback;
    }
    setTargetsByRemoval(next);
  }, [open, removals, selectorOptions, defaultTargetId]);

  if (!open) return null;

  const allMapped = removals.every((r) => {
    const target = targetsByRemoval[r.id];
    return target && target !== r.id;
  });

  const handleConfirm = () => {
    const remaps: PriorityRemap[] = removals.map((r) => ({
      fromOptionId: r.id,
      toOptionId: targetsByRemoval[r.id],
    }));
    onConfirm(remaps);
  };

  return (
    <div style={overlayStyle} onClick={onCancel}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <h3 style={titleStyle}>Map priorities before removal</h3>
        <p style={subtitleStyle}>
          Some removed priorities are still assigned to activities. Choose a replacement for each, then save.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {removals.map((row) => (
            <div key={row.id} style={rowStyle}>
              <div style={{ marginBottom: 8 }}>
                <PriorityOptionLabel label={row.name} color={row.color} size={20} />
                <span style={{ marginLeft: 8, fontSize: 12, color: '#667085' }}>
                  {row.activityCount} activit{row.activityCount === 1 ? 'y' : 'ies'}
                </span>
              </div>
              <PriorityOptionSelector
                value={targetsByRemoval[row.id] ?? defaultTargetId}
                options={selectorOptions.filter((o) => o.id !== row.id)}
                disabled={saving || selectorOptions.length <= 1}
                placeholder="Select replacement"
                onChange={(nextId) => {
                  if (!nextId) return;
                  setTargetsByRemoval((prev) => ({ ...prev, [row.id]: nextId }));
                }}
              />
            </div>
          ))}
        </div>

        <div style={actionsStyle}>
          <button type="button" onClick={onCancel} style={cancelBtnStyle} disabled={saving}>
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={saving || !allMapped || selectorOptions.length === 0}
            style={confirmBtnStyle}
          >
            {saving ? 'Saving…' : 'Save and apply'}
          </button>
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(16, 24, 40, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 12000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: 'min(520px, 92vw)',
  maxHeight: '85vh',
  overflowY: 'auto',
  boxShadow: '0 12px 32px rgba(16, 24, 40, 0.18)',
};

const titleStyle: React.CSSProperties = { margin: '0 0 8px', fontSize: 18, fontWeight: 600, color: '#111827' };
const subtitleStyle: React.CSSProperties = { margin: '0 0 20px', fontSize: 13, color: '#667085', lineHeight: 1.5 };
const rowStyle: React.CSSProperties = {
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#F9FAFB',
};
const actionsStyle: React.CSSProperties = {
  marginTop: 20,
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 8,
};
const cancelBtnStyle: React.CSSProperties = {
  padding: '8px 14px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
  fontSize: 13,
  cursor: 'pointer',
};
const confirmBtnStyle: React.CSSProperties = {
  padding: '8px 14px',
  border: 'none',
  borderRadius: 6,
  background: '#111827',
  color: '#fff',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};
