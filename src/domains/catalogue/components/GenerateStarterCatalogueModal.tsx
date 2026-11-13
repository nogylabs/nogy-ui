import { useEffect, type CSSProperties } from 'react';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import NgSpinner from '../../../shared/loading/NgSpinner';
import CatalogueTypeIcon from './CatalogueTypeIcon';

type Props = {
  open: boolean;
  loading: boolean;
  error: string | null;
  onClose: () => void;
};

export default function GenerateStarterCatalogueModal({ open, loading, error, onClose }: Props) {
  useCancelOnEscape(open && !loading, onClose);

  useEffect(() => {
    if (!open || loading || error) return;
    const t = window.setTimeout(() => onClose(), 900);
    return () => window.clearTimeout(t);
  }, [open, loading, error, onClose]);

  if (!open) return null;

  return (
    <div style={overlayStyle} role="dialog" aria-modal="true" aria-labelledby="generate-sample-title">
      <div style={panelStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <CatalogueTypeIcon kind="product" size={18} box={36} />
          <div>
            <h2 id="generate-sample-title" style={{ margin: 0, fontSize: 17, fontWeight: 650 }}>
              Generate sample catalogue
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
              Creates example Products, Services, Components, Versions, and relationships.
            </p>
          </div>
        </div>

        <div style={bodyStyle}>
          {loading ? (
            <>
              <NgSpinner size="md" />
              <div style={{ fontSize: 14, fontWeight: 550 }}>Creating sample data…</div>
              <div style={{ fontSize: 12, color: '#64748b' }}>This usually takes a few seconds.</div>
            </>
          ) : error ? (
            <>
              <div style={{ fontSize: 14, color: '#b91c1c', fontWeight: 550 }}>Could not generate samples</div>
              <div style={{ fontSize: 13, color: '#64748b', marginTop: 6 }}>{error}</div>
              <button type="button" style={closeBtnStyle} onClick={onClose}>
                Close
              </button>
            </>
          ) : (
            <>
              <div style={{ fontSize: 14, fontWeight: 550, color: '#15803d' }}>Sample catalogue ready</div>
              <div style={{ fontSize: 12, color: '#64748b' }}>You can review it under Products &amp; Services.</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.4)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1200,
  padding: 16,
};

const panelStyle: CSSProperties = {
  width: '100%',
  maxWidth: 420,
  background: 'var(--ng-surface, #fff)',
  borderRadius: 12,
  border: '1px solid var(--ng-border, #e2e8f0)',
  padding: 20,
  boxShadow: '0 16px 40px rgba(15, 23, 42, 0.18)',
};

const bodyStyle: CSSProperties = {
  marginTop: 18,
  minHeight: 100,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  textAlign: 'center',
};

const closeBtnStyle: CSSProperties = {
  marginTop: 12,
  border: '1px solid #e2e8f0',
  background: '#fff',
  borderRadius: 8,
  padding: '8px 14px',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};
