import type { CSSProperties } from 'react';
import { Download, X } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import { NgSpinner } from '../../../shared/loading';

export type WikiExportPdfModalPhase = 'generating' | 'ready' | 'error';

type Props = {
  open: boolean;
  phase: WikiExportPdfModalPhase;
  pageTitle: string;
  errorMessage?: string | null;
  onDownload: () => void;
  onClose: () => void;
};

/**
 * Confluence-like export progress (NG-758): spinner while generating, then Download.
 * Chrome matches FeedbackModal overlay / panel.
 */
export default function WikiExportPdfModal({
  open,
  phase,
  pageTitle,
  errorMessage,
  onDownload,
  onClose,
}: Props) {
  if (!open) return null;

  const title =
    phase === 'generating'
      ? 'Preparing PDF'
      : phase === 'ready'
        ? 'PDF ready'
        : 'Could not export PDF';

  return (
    <div
      style={overlayStyle}
      onClick={() => {
        if (phase !== 'generating') onClose();
      }}
      role="presentation"
    >
      <div
        style={modalStyle}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wiki-export-pdf-title"
        aria-busy={phase === 'generating'}
      >
        <div style={headerStyle}>
          <h3 id="wiki-export-pdf-title" style={{ fontSize: 18, fontWeight: 600, color: '#111827', margin: 0 }}>
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            style={{
              ...closeBtnStyle,
              opacity: phase === 'generating' ? 0.45 : 1,
              cursor: phase === 'generating' ? 'not-allowed' : 'pointer',
            }}
            aria-label="Close"
            disabled={phase === 'generating'}
          >
            <X size={20} />
          </button>
        </div>

        {phase === 'generating' ? (
          <div style={bodyCenterStyle}>
            <NgSpinner size="lg" decorative />
            <p style={copyStyle}>
              Generating PDF for <strong>{pageTitle || 'this page'}</strong>…
            </p>
            <p style={{ ...copyStyle, color: '#98A2B3', marginTop: 4 }}>This can take a moment for large pages.</p>
          </div>
        ) : null}

        {phase === 'ready' ? (
          <div style={bodyCenterStyle}>
            <p style={copyStyle}>
              Your PDF for <strong>{pageTitle || 'this page'}</strong> is ready.
            </p>
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center', gap: 8 }}>
              <ActionButton text="Close" color="gray" enabled onClick={onClose} />
              <ActionButton text="Download" icon={Download} color="black" enabled onClick={onDownload} />
            </div>
          </div>
        ) : null}

        {phase === 'error' ? (
          <div>
            <p style={{ margin: 0, fontSize: 14, color: '#344054', lineHeight: 1.5 }}>
              {errorMessage || 'Could not export this page to PDF.'}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
              <ActionButton text="Close" color="black" enabled onClick={onClose} />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1100,
};

const modalStyle: CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: '90%',
  maxWidth: 440,
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
};

const headerStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 12,
};

const closeBtnStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 4,
  color: '#667085',
  display: 'flex',
  alignItems: 'center',
};

const bodyCenterStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  textAlign: 'center',
  padding: '8px 0 4px',
  gap: 12,
};

const copyStyle: CSSProperties = {
  margin: 0,
  fontSize: 14,
  color: '#344054',
  lineHeight: 1.5,
};
