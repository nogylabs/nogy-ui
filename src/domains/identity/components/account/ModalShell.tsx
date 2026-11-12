import { X } from 'lucide-react';
import type { ReactNode } from 'react';

export default function ModalShell({
  title,
  children,
  footer,
  onClose,
  zIndex = 1000,
}: {
  title: string;
  children: ReactNode;
  footer: ReactNode;
  onClose: () => void;
  zIndex?: number;
}) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex,
      }}
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        style={{
          background: 'var(--ng-surface-panel, #fff)',
          borderRadius: 12,
          width: 'min(480px, 92vw)',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.12)',
          border: '1px solid #EAECF0',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid #EAECF0' }}>
          <h2 id="account-modal-title" style={{ fontSize: 18, fontWeight: 600, margin: 0, color: '#101828' }}>
            {title}
          </h2>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }} aria-label="Close">
            <X size={20} color="#667085" />
          </button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
        <div style={{ padding: '12px 20px 20px', borderTop: '1px solid #F2F4F7' }}>{footer}</div>
      </div>
    </div>
  );
}
