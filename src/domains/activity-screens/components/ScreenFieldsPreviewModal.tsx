import { X } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';

type PreviewField = {
  id: string;
  name: string;
  type?: string;
  isSystem?: boolean;
  required?: boolean;
};

type Props = {
  isOpen: boolean;
  screenName: string;
  fields: PreviewField[];
  onClose: () => void;
};

export default function ScreenFieldsPreviewModal({ isOpen, screenName, fields, onClose }: Props) {
  if (!isOpen) return null;

  return (
    <div style={overlayStyle} onClick={onClose} role="presentation">
      <div style={modalStyle} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div style={headerStyle}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600, color: '#111827' }}>{screenName}</div>
            <div style={{ fontSize: 13, color: '#667085', marginTop: 4 }}>
              Fields on this screen (preview only)
            </div>
          </div>
          <button type="button" onClick={onClose} style={closeBtnStyle} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div style={bodyStyle}>
          {fields.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#667085', fontSize: 13 }}>
              No fields on this screen.
            </div>
          ) : (
            <div style={listStyle}>
              {fields.map((f) => (
                <div key={f.id} style={rowStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <span style={{ fontWeight: 500, color: '#111827' }}>{f.name}</span>
                    {f.isSystem ? <span style={sysBadgeStyle}>SYSTEM</span> : null}
                    {f.required ? <span style={reqBadgeStyle}>Required</span> : null}
                  </div>
                  {f.type ? <span style={{ fontSize: 12, color: '#667085' }}>{f.type}</span> : null}
                </div>
              ))}
            </div>
          )}
        </div>
        <div style={footerStyle}>
          <ActionButton text="Close" color="gray" size="md" onClick={onClose} />
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 2200,
  background: 'rgba(0,0,0,0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const modalStyle: React.CSSProperties = {
  width: 'min(560px, 92vw)',
  maxHeight: '80vh',
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
};

const headerStyle: React.CSSProperties = {
  padding: '16px 20px',
  borderBottom: '1px solid #EAECF0',
  display: 'flex',
  justifyContent: 'space-between',
  gap: 12,
};

const bodyStyle: React.CSSProperties = {
  padding: 16,
  overflow: 'auto',
  flex: 1,
  minHeight: 0,
};

const listStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  overflow: 'hidden',
};

const rowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  padding: '10px 12px',
  borderBottom: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
};

const sysBadgeStyle: React.CSSProperties = {
  fontSize: 10,
  color: '#027A48',
  background: '#ECFDF3',
  padding: '2px 6px',
  borderRadius: 4,
  fontWeight: 600,
};

const reqBadgeStyle: React.CSSProperties = {
  fontSize: 10,
  color: '#B54708',
  background: '#FFFAEB',
  padding: '2px 6px',
  borderRadius: 4,
  fontWeight: 600,
};

const footerStyle: React.CSSProperties = {
  padding: '12px 16px',
  borderTop: '1px solid #EAECF0',
  display: 'flex',
  justifyContent: 'flex-end',
};

const closeBtnStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: '#667085',
  display: 'inline-flex',
  padding: 4,
};
