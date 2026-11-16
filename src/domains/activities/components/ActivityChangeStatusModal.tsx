import { useEffect, useState, type CSSProperties } from 'react';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import ActivityChangeStatusPanel, { type ChangeStatusActivity } from './ActivityChangeStatusPanel';

type Props = {
  open: boolean;
  activities: ChangeStatusActivity[];
  onClose: () => void;
  onChanged: () => void | Promise<void>;
};

const DIALOG_MIN_HEIGHT_PX = 220;
/** ~6 status rows @ 44px + field chrome (NGDEV-372-P7). */
const STATUS_MENU_GROW_PX = 6 * 44 + 24;

export default function ActivityChangeStatusModal({ open, activities, onClose, onChanged }: Props) {
  useCancelOnEscape(open, onClose);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

  useEffect(() => {
    if (!open) setStatusMenuOpen(false);
  }, [open]);

  if (!open || activities.length === 0) return null;

  const title =
    activities.length === 1 ? 'Change status' : `Change status (${activities.length})`;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div
        style={{
          ...dialogStyle,
          minHeight: statusMenuOpen ? DIALOG_MIN_HEIGHT_PX + STATUS_MENU_GROW_PX : DIALOG_MIN_HEIGHT_PX,
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div style={headerStyle}>
          <h2 style={titleStyle}>{title}</h2>
          <button type="button" onClick={onClose} style={closeStyle} aria-label="Close">
            ×
          </button>
        </div>
        <ActivityChangeStatusPanel
          activities={activities}
          onCancel={onClose}
          onStatusMenuOpenChange={setStatusMenuOpen}
          onChanged={async () => {
            await onChanged();
            onClose();
          }}
        />
      </div>
    </div>
  );
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(16, 24, 40, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1200,
  padding: 16,
};

const dialogStyle: CSSProperties = {
  width: '100%',
  maxWidth: 440,
  background: '#FFFFFF',
  borderRadius: 12,
  border: '1px solid #EAECF0',
  boxShadow: '0 12px 40px rgba(16, 24, 40, 0.18)',
  padding: 20,
  maxHeight: '90vh',
  // Do not clip inline StatusTagSelector (was overflowY:auto — NGDEV-372-P7)
  overflow: 'visible',
};

const headerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  marginBottom: 16,
};

const titleStyle: CSSProperties = {
  margin: 0,
  fontSize: 16,
  fontWeight: 700,
  color: '#101828',
};

const closeStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  fontSize: 22,
  lineHeight: 1,
  color: '#667085',
  cursor: 'pointer',
};
