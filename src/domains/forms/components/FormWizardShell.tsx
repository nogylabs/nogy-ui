import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { X } from 'lucide-react';
import '../content/form-wizard.css';
import FormWizardLeftRail, { type FormWizardStep } from './FormWizardLeftRail';

export default function FormWizardShell({
  steps,
  stepIndex,
  onClose,
  children,
  footer,
  error,
}: {
  steps: FormWizardStep[];
  stepIndex: number;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
  error?: string;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const progress = `${((stepIndex + 1) / steps.length) * 100}%`;

  return (
    <div className="ng-form-wizard__overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="ng-form-wizard__shell" onClick={(event) => event.stopPropagation()}>
        <button type="button" aria-label="Close" onClick={onClose} style={closeStyle}>
          <X size={20} />
        </button>
        <FormWizardLeftRail steps={steps} stepIndex={stepIndex} />
        <div className="ng-form-wizard__right">
          <div style={{ height: 4, background: 'var(--ng-border)', flexShrink: 0 }}>
            <div style={{ height: '100%', width: progress, background: 'var(--ng-primary)' }} />
          </div>
          <div className="ng-form-wizard__content">
            {error ? <div style={errorStyle}>{error}</div> : null}
            {children}
          </div>
          <div className="ng-form-wizard__footer">{footer}</div>
        </div>
      </div>
    </div>
  );
}

const closeStyle: React.CSSProperties = {
  position: 'absolute',
  top: 16,
  right: 16,
  zIndex: 3,
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: '#9CA3AF',
  padding: 4,
};

const errorStyle: React.CSSProperties = {
  padding: 12,
  background: '#FEF2F2',
  border: '1px solid #FECACA',
  borderRadius: 8,
  color: '#DC2626',
  fontSize: 13,
  marginBottom: 16,
};
