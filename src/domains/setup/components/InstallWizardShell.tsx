import type { ReactNode } from 'react';
import '../content/install-wizard.css';
import type { InstallWizardStage } from '../content/install-wizard-copy';
import InstallWizardLeftRail from './InstallWizardLeftRail';

const STAGE_PROGRESS: Record<InstallWizardStage, number> = {
  welcome: 15,
  database: 25,
  credentials: 45,
  progress: 75,
  complete: 100,
};

export default function InstallWizardShell({
  stage,
  children,
  footer,
  error,
}: {
  stage: InstallWizardStage;
  children: ReactNode;
  footer: ReactNode;
  error?: string;
}) {
  const progress = `${STAGE_PROGRESS[stage]}%`;

  return (
    <div className="ng-install-wizard__overlay" role="dialog" aria-modal="true">
      <div className="ng-install-wizard__shell">
        <InstallWizardLeftRail stage={stage} />
        <div className="ng-install-wizard__right">
          <div style={{ height: 4, background: '#F3F4F6', flexShrink: 0 }}>
            <div style={{ height: '100%', width: progress, background: '#16A34A', transition: 'width 0.3s ease' }} />
          </div>
          <div className="ng-install-wizard__content">
            {error ? <div style={errorStyle}>{error}</div> : null}
            {children}
          </div>
          <div className="ng-install-wizard__footer">{footer}</div>
        </div>
      </div>
    </div>
  );
}

const errorStyle: React.CSSProperties = {
  padding: 12,
  background: '#FEF2F2',
  border: '1px solid #FECACA',
  borderRadius: 8,
  color: '#DC2626',
  fontSize: 13,
  marginBottom: 16,
};
