import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';

export type ConfirmDeleteWarningBullet = string | { label: string; href?: string };

type ConfirmDeleteModalProps = {
  isOpen: boolean;
  title: string;
  message: React.ReactNode;
  itemLabel: string;
  /** When false, destructive action confirms without typing the item name (e.g. archive / soft-offline). */
  requireTypedConfirm?: boolean;
  confirmLabel?: string;
  confirmPlaceholder?: string;
  warningBullets?: ConfirmDeleteWarningBullet[];
  confirmButtonLabel?: string;
  loading?: boolean;
  /** When true, confirm stays disabled even when typed text matches (e.g. purge preview loading). */
  confirmExtraDisabled?: boolean;
  /** Optional checkbox (e.g. archive children). Controlled by parent. */
  checkbox?: {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  };
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmDeleteModal({
  isOpen,
  title,
  message,
  itemLabel,
  requireTypedConfirm = true,
  confirmLabel = 'Type the item name to confirm:',
  confirmPlaceholder,
  warningBullets = [],
  confirmButtonLabel = 'Delete',
  loading = false,
  confirmExtraDisabled = false,
  checkbox,
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setConfirmText('');
  }, [isOpen]);

  const canConfirm = useMemo(
    () =>
      (requireTypedConfirm ? confirmText === itemLabel : true) && !confirmExtraDisabled,
    [confirmText, itemLabel, requireTypedConfirm, confirmExtraDisabled]
  );

  if (!isOpen) return null;

  return (
    <div style={overlayStyle} onClick={onCancel}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600, color: '#B42318', margin: 0 }}>{title}</h3>
          <button type="button" onClick={onCancel} style={closeBtnStyle} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div style={{ fontSize: 14, color: '#344054' }}>{message}</div>

        {checkbox ? (
          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              marginTop: 14,
              fontSize: 14,
              color: '#344054',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={checkbox.checked}
              disabled={loading}
              onChange={(e) => checkbox.onChange(e.target.checked)}
              style={{ marginTop: 3 }}
            />
            <span>{checkbox.label}</span>
          </label>
        ) : null}

        {warningBullets.length > 0 ? (
          <div style={warningBoxStyle}>
            <ul style={{ margin: 0, paddingLeft: 18, color: '#7A2E0E', fontSize: 13 }}>
              {warningBullets.map((b, idx) => {
                const item = typeof b === 'string' ? { label: b } : b;
                const key = `${idx}-${item.label}`;
                return (
                  <li key={key} style={{ margin: '6px 0' }}>
                    {item.href ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#7A2E0E', textDecoration: 'underline' }}
                      >
                        {item.label}
                      </a>
                    ) : (
                      item.label
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {requireTypedConfirm ? (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 13, color: '#667085', marginBottom: 8, lineHeight: 1.5 }}>
              <span>{confirmLabel}</span>
              {itemLabel ? (
                <>
                  {' '}
                  <strong
                    style={{
                      color: '#111827',
                      fontWeight: 600,
                      userSelect: 'all',
                      wordBreak: 'break-word',
                    }}
                    title="Copy this text and paste it into the field below"
                  >
                    {itemLabel}
                  </strong>
                </>
              ) : null}
            </div>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={confirmPlaceholder || itemLabel}
              style={inputStyle}
              autoFocus
              disabled={loading}
            />
          </div>
        ) : null}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
          <button type="button" onClick={onCancel} style={cancelBtnStyle} disabled={loading}>
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              ...deleteBtnStyle,
              opacity: canConfirm && !loading ? 1 : 0.5,
              cursor: canConfirm && !loading ? 'pointer' : 'not-allowed',
            }}
            disabled={!canConfirm || loading}
          >
            {loading ? 'Deleting…' : confirmButtonLabel}
          </button>
        </div>
      </div>
    </div>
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
  zIndex: 2000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: '90%',
  maxWidth: 520,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 12,
};

const closeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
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

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '10px 20px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const deleteBtnStyle: React.CSSProperties = {
  padding: '10px 20px',
  border: 'none',
  borderRadius: 8,
  background: '#D92D20',
  color: '#fff',
  fontSize: 14,
  fontWeight: 600,
};

