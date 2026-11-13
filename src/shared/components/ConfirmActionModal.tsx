import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import ActionButton from './ActionButton';

export type ConfirmActionWarningBullet = string;

type ConfirmActionModalProps = {
  open: boolean;
  title: string;
  message: ReactNode;
  /** Shown below the main message (e.g. reassurance that the user account is not deleted). */
  subtitle?: ReactNode;
  warningBullets?: ConfirmActionWarningBullet[];
  /** NG-763 — e.g. cascade checkbox under warnings */
  extraContent?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmActionModal({
  open,
  title,
  message,
  subtitle,
  warningBullets = [],
  extraContent,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmActionModalProps) {
  if (!open) return null;

  return (
    <div style={overlayStyle} onClick={() => !loading && onCancel()}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600, color: '#B42318', margin: 0 }}>{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            style={{ ...iconBtn, opacity: loading ? 0.4 : 1, cursor: loading ? 'not-allowed' : 'pointer' }}
            aria-label="Close"
            disabled={loading}
          >
            <X size={20} />
          </button>
        </div>

        <div style={{ fontSize: 14, color: '#344054', lineHeight: 1.5 }}>{message}</div>

        {subtitle ? (
          <p style={{ fontSize: 13, color: '#667085', margin: '12px 0 0', lineHeight: 1.5 }}>{subtitle}</p>
        ) : null}

        {warningBullets.length > 0 ? (
          <div style={warningBoxStyle}>
            <ul style={{ margin: 0, paddingLeft: 18, color: '#7A2E0E', fontSize: 13 }}>
              {warningBullets.map((label, idx) => (
                <li key={`${idx}-${label}`} style={{ margin: '6px 0' }}>
                  {label}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {extraContent ? <div style={{ marginTop: 14 }}>{extraContent}</div> : null}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
          <ActionButton text={cancelLabel} color="gray" enabled={!loading} onClick={onCancel} />
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            style={{
              ...dangerBtnStyle,
              opacity: loading ? 0.6 : 1,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1100,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  minWidth: 360,
  maxWidth: 520,
  width: '100%',
  boxShadow: '0 20px 40px rgba(0, 0, 0, 0.12)',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 12,
};

const iconBtn: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
};

const warningBoxStyle: React.CSSProperties = {
  marginTop: 14,
  padding: 12,
  borderRadius: 10,
  border: '1px solid #FEC84B',
  background: '#FFFAEB',
};

const dangerBtnStyle: React.CSSProperties = {
  padding: '8px 12px',
  border: 'none',
  borderRadius: 8,
  background: '#B42318',
  color: '#fff',
  fontSize: 13,
  fontWeight: 600,
};
