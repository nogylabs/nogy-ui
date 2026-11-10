import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Copy, Eye, EyeOff } from 'lucide-react';
import ActionButton from '../../../../shared/components/ActionButton';
import { showToast } from '../../../../shared/components/toast';
import ModalShell from './ModalShell';

type Props = {
  token: string;
  onClose: () => void;
};

export default function PersonalAccessTokenRevealModal({ token, onClose }: Props) {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      showToast({ variant: 'green', message: 'Copied to clipboard' });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ variant: 'red', message: 'Copy failed' });
    }
  };

  return (
    <ModalShell
      title="Token created"
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <ActionButton text="Done" color="black" onClick={onClose} />
        </div>
      }
    >
      <p style={warningStyle}>Copy this token now. You will not be able to see it again.</p>
      <label style={labelStyle} htmlFor="pat-reveal-value">
        Personal access token
      </label>
      <div style={fieldRowStyle}>
        <input
          id="pat-reveal-value"
          readOnly
          value={token}
          type={visible ? 'text' : 'password'}
          style={secretInputStyle}
          aria-label="Personal access token"
          onFocus={(e) => e.target.select()}
        />
        <button
          type="button"
          style={iconBtnStyle}
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide token' : 'Show token'}
          title={visible ? 'Hide token' : 'Show token'}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
        <button
          type="button"
          style={iconBtnStyle}
          onClick={() => void handleCopy()}
          aria-label="Copy token"
          title={copied ? 'Copied' : 'Copy token'}
        >
          <Copy size={18} />
        </button>
      </div>
    </ModalShell>
  );
}

const warningStyle: CSSProperties = {
  color: '#B54708',
  fontSize: 13,
  marginTop: 0,
  marginBottom: 12,
  lineHeight: 1.5,
};

const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 600,
  color: '#344054',
  marginBottom: 6,
};

const fieldRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'stretch',
  width: '100%',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#F9FAFB',
  overflow: 'hidden',
};

const secretInputStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  border: 'none',
  outline: 'none',
  padding: '10px 12px',
  fontSize: 14,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  background: 'transparent',
  color: '#111827',
};

const iconBtnStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 40,
  flexShrink: 0,
  border: 'none',
  borderLeft: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
  cursor: 'pointer',
  color: '#667085',
};
