import ActionButton from '../../../shared/components/ActionButton';
import { INSTALL_COPY } from '../content/install-wizard-copy';
import '../content/install-wizard.css';

export default function SetupConfiguringScreen({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="ng-install-page">
      <div className="ng-install-card">
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.08, color: '#6B7280', marginBottom: 8 }}>
          NOGIRA
        </div>
        <h1 style={{ margin: '0 0 12px', fontSize: 28, fontWeight: 700, color: '#111827' }}>
          {INSTALL_COPY.configuringTitle}
        </h1>
        <p style={{ margin: '0 0 24px', fontSize: 15, color: '#6B7280', lineHeight: 1.5 }}>
          {INSTALL_COPY.configuringBody}
        </p>
        {onRetry ? <ActionButton text="Refresh status" color="black" size="md" onClick={onRetry} /> : null}
      </div>
    </div>
  );
}
