import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import ActionButton from '../ActionButton';
import InlineEditableText from './InlineEditableText';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  name: string;
  description: string;
  onNameChange: (next: string) => void;
  onDescriptionChange: (next: string) => void;
  /** When true, description is omitted from the header (caller renders it in the body). */
  hideDescription?: boolean;
  readOnly?: boolean;
  banner?: ReactNode;
  children: ReactNode;
  saveLabel: string;
  onSave: () => void;
  saving?: boolean;
  saveEnabled?: boolean;
  maxWidth?: string | number;
  /** When set with showBack, renders Back between Cancel and primary (multi-step editors). */
  showBack?: boolean;
  onBack?: () => void;
  backEnabled?: boolean;
};

/**
 * CreateActivity-style chrome: fixed header (border line), scroll body, fixed footer (border line).
 */
export default function ConfigurationEditorModal({
  isOpen,
  onClose,
  name,
  description,
  onNameChange,
  onDescriptionChange,
  hideDescription = false,
  readOnly = false,
  banner,
  children,
  saveLabel,
  onSave,
  saving = false,
  saveEnabled = true,
  maxWidth = 'min(1440px, 95vw)',
  showBack = false,
  onBack,
  backEnabled = true,
}: Props) {
  if (!isOpen) return null;

  return (
    <div style={overlayStyle} onClick={onClose} role="presentation">
      <div
        style={{ ...modalStyle, maxWidth }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={name || 'Configuration editor'}
      >
        <div style={headerStyle}>
          <div style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
            <InlineEditableText
              variant="title"
              value={name}
              onChange={onNameChange}
              readOnly={readOnly}
              required
              placeholder="Untitled"
            />
            {!hideDescription ? (
              <div style={{ marginTop: 8 }}>
                <InlineEditableText
                  variant="description"
                  value={description}
                  onChange={onDescriptionChange}
                  readOnly={readOnly}
                  emptyHint="Add a description…"
                />
              </div>
            ) : null}
          </div>
          <button type="button" onClick={onClose} style={closeBtnStyle} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div style={bodyStyle}>
          {banner ? <div style={{ flexShrink: 0, marginBottom: 8 }}>{banner}</div> : null}
          <div style={contentInnerStyle}>{children}</div>
        </div>

        <div style={footerStyle}>
          <ActionButton text="Cancel" color="gray" size="md" onClick={onClose} enabled={!saving} />
          {showBack && onBack ? (
            <ActionButton
              text="Back"
              color="gray"
              size="md"
              onClick={onBack}
              enabled={!saving && backEnabled}
            />
          ) : null}
          {!readOnly && (
            <ActionButton
              text={saving ? 'Saving…' : saveLabel}
              color="black"
              size="md"
              onClick={onSave}
              enabled={!saving && saveEnabled && Boolean(name.trim())}
            />
          )}
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  width: '95%',
  height: '95vh',
  maxHeight: '95vh',
  display: 'flex',
  flexDirection: 'column',
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
  overflow: 'hidden',
};

const headerStyle: React.CSSProperties = {
  padding: '20px 24px',
  borderBottom: '1px solid #EAECF0',
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 12,
  flexShrink: 0,
};

const bodyStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflow: 'hidden',
  padding: '20px 24px',
  display: 'flex',
  flexDirection: 'column',
};

const contentInnerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  flex: 1,
  minHeight: 0,
  height: '100%',
};

const footerStyle: React.CSSProperties = {
  padding: '16px 24px',
  borderTop: '1px solid #EAECF0',
  display: 'flex',
  gap: 12,
  justifyContent: 'flex-end',
  flexShrink: 0,
  background: 'var(--ng-surface-panel, #fff)',
};

const closeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  display: 'flex',
  alignItems: 'center',
  color: '#667085',
  flexShrink: 0,
};
