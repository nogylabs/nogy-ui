import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import ActionButton from '../../../../shared/components/ActionButton';
import StatusLabel from '../../../../shared/components/StatusLabel';
import type { ActivityValidStatus } from '../../lib/myWorkDropResolver';
import type { MyWorkColumnCard } from '../../lib/myWorkColumns';
import { MY_WORK_COLUMN_LABELS, type MyWorkColumnKey } from '../../lib/myWorkColumns';

type Props = {
  card: MyWorkColumnCard;
  targetColumn: MyWorkColumnKey;
  candidates: ActivityValidStatus[];
  onClose: () => void;
  onPick: (statusId: string) => void | Promise<void>;
  saving?: boolean;
};

export default function MyWorkStatusTransitionModal({ card, targetColumn, candidates, onClose, onPick, saving }: Props) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Defer outside-click so the drop pointerup/mousedown that opened the modal does not close it (NG-757-P10).
    let remove: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      const onDown = (e: MouseEvent) => {
        if (!modalRef.current?.contains(e.target as Node)) onClose();
      };
      document.addEventListener('mousedown', onDown);
      remove = () => document.removeEventListener('mousedown', onDown);
    }, 150);
    return () => {
      window.clearTimeout(timer);
      remove?.();
    };
  }, [onClose]);

  return (
    <div style={overlayStyle}>
      <div style={modalStyle} ref={modalRef}>
        <div style={headerStyle}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#111827' }}>Choose status</div>
            <div style={{ fontSize: 12, color: '#667085', marginTop: 2 }}>
              Move <strong>{card.activityKey}</strong> to {MY_WORK_COLUMN_LABELS[targetColumn]}
            </div>
          </div>
          <button type="button" style={iconCloseStyle} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
          {candidates.length === 0 ? (
            <div style={{ fontSize: 13, color: '#667085' }}>No valid transitions available.</div>
          ) : (
            candidates.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={saving}
                onClick={() => void onPick(s.id)}
                style={listBtnStyle}
              >
                <StatusLabel statusName={s.name} statusCategory={s.category} />
              </button>
            ))
          )}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: 12, borderTop: '1px solid #EAECF0' }}>
          <ActionButton text="Cancel" color="gray" enabled={!saving} onClick={onClose} />
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(17, 24, 39, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 18,
  zIndex: 1100,
};

const modalStyle: React.CSSProperties = {
  width: 'min(480px, 100%)',
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  border: '1px solid #EAECF0',
  boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
  overflow: 'hidden',
};

const headerStyle: React.CSSProperties = {
  padding: 14,
  borderBottom: '1px solid #EAECF0',
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 12,
};

const iconCloseStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
  border: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const listBtnStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  padding: 10,
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#fff',
  cursor: 'pointer',
};
