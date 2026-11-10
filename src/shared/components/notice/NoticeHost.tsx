import { AlertTriangle, Info, X, XCircle } from 'lucide-react';
import ActionButton from '../ActionButton';
import type { ConfirmPayload, NoticePayload, NoticeVariant } from './notice-types';

const TITLE_DEFAULT: Record<NoticeVariant, string> = {
  info: 'Notice',
  warning: 'Warning',
  error: 'Something went wrong',
};

const TITLE_COLOR: Record<NoticeVariant, string> = {
  info: 'var(--ng-fg, #111827)',
  warning: '#B54708',
  error: '#B42318',
};

type NoticeProps = {
  notice: NoticePayload | null;
  onDismiss: () => void;
};

export function NoticeModal({ notice, onDismiss }: NoticeProps) {
  if (!notice) return null;
  const Icon = notice.variant === 'error' ? XCircle : notice.variant === 'warning' ? AlertTriangle : Info;
  const title = notice.title || TITLE_DEFAULT[notice.variant];

  return (
    <div style={overlayStyle} onClick={onDismiss} role="presentation">
      <div
        style={modalStyle}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="ng-notice-title"
        aria-describedby="ng-notice-body"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={headerStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <Icon size={20} color={TITLE_COLOR[notice.variant]} aria-hidden />
            <h3 id="ng-notice-title" style={{ margin: 0, fontSize: 18, fontWeight: 600, color: TITLE_COLOR[notice.variant] }}>
              {title}
            </h3>
          </div>
          <button type="button" onClick={onDismiss} style={iconBtn} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <p id="ng-notice-body" style={{ margin: 0, fontSize: 14, color: 'var(--ng-fg, #344054)', lineHeight: 1.5 }}>
          {notice.message}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
          <ActionButton text="OK" color="black" onClick={onDismiss} />
        </div>
      </div>
    </div>
  );
}

type ConfirmProps = {
  confirm: ConfirmPayload | null;
  onResolve: (ok: boolean) => void;
};

export function ConfirmModal({ confirm, onResolve }: ConfirmProps) {
  if (!confirm) return null;
  const danger = (confirm.variant || 'warning') === 'danger';
  const titleColor = danger ? '#B42318' : '#B54708';

  return (
    <div style={overlayStyle} onClick={() => onResolve(false)} role="presentation">
      <div
        style={modalStyle}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="ng-confirm-title"
        aria-describedby="ng-confirm-body"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={headerStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <AlertTriangle size={20} color={titleColor} aria-hidden />
            <h3 id="ng-confirm-title" style={{ margin: 0, fontSize: 18, fontWeight: 600, color: titleColor }}>
              {confirm.title}
            </h3>
          </div>
          <button type="button" onClick={() => onResolve(false)} style={iconBtn} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <p id="ng-confirm-body" style={{ margin: 0, fontSize: 14, color: 'var(--ng-fg, #344054)', lineHeight: 1.5 }}>
          {confirm.message}
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
          <ActionButton text={confirm.cancelLabel || 'Cancel'} color="gray" onClick={() => onResolve(false)} />
          {danger ? (
            <button type="button" onClick={() => onResolve(true)} style={dangerBtnStyle}>
              {confirm.confirmLabel || 'Confirm'}
            </button>
          ) : (
            <ActionButton text={confirm.confirmLabel || 'Confirm'} color="black" onClick={() => onResolve(true)} />
          )}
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
  zIndex: 1200,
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
  gap: 12,
};

const iconBtn: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  padding: 4,
  color: 'var(--ng-fg-muted, #667085)',
};

const dangerBtnStyle: React.CSSProperties = {
  padding: '8px 12px',
  border: 'none',
  borderRadius: 8,
  background: '#B42318',
  color: '#fff',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};
