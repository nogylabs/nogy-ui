import { ArrowLeft, CloudOff, Database, RefreshCw, Server } from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { useNavigate } from 'react-router-dom';
import { INSTALL_COPY } from '../content/install-wizard-copy';
import '../content/install-wizard.css';

export type ServiceUnavailableVariant = 'core' | 'database';

type ServiceUnavailableErrorPageProps = {
  variant: ServiceUnavailableVariant;
  onRetry: () => void;
  errorCode?: string | null;
  message?: string | null;
};

function ServiceNode({
  icon: Icon,
  label,
}: {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
}) {
  return (
    <div className="ng-svc-error__node">
      <div className="ng-svc-error__node-icon">
        <Icon className="ng-svc-error__lucide" strokeWidth={1.7} />
      </div>
      <span className="ng-svc-error__node-label">{label}</span>
    </div>
  );
}

export default function ServiceUnavailableErrorPage({
  variant,
  onRetry,
  errorCode,
  message,
}: ServiceUnavailableErrorPageProps) {
  const navigate = useNavigate();
  const [isRetrying, setIsRetrying] = useState(false);
  const code = errorCode || INSTALL_COPY.defaultErrorCode;
  const supportCode =
    variant === 'database' ? INSTALL_COPY.databaseSupportCode : INSTALL_COPY.coreSupportCode;
  const title =
    variant === 'database' ? INSTALL_COPY.databaseUnavailableTitle : INSTALL_COPY.unavailableTitle;
  const body =
    variant === 'database'
      ? message?.trim() || INSTALL_COPY.databaseUnavailableBody
      : INSTALL_COPY.unavailableBody;

  const retry = () => {
    setIsRetrying(true);
    onRetry();
    window.setTimeout(() => {
      setIsRetrying(false);
    }, 650);
  };

  return (
    <main className="ng-svc-error">
      <div className="ng-svc-error__frame">
        <header className="ng-svc-error__header">
          <button
            type="button"
            className="ng-svc-error__brand"
            onClick={() => navigate('/login')}
            aria-label="Go to NoGira login"
          >
            <span className="ng-svc-error__mark">N</span>
            <span className="ng-svc-error__brand-name">NoGira</span>
          </button>

          <div className="ng-svc-error__status">
            <span className="ng-svc-error__pulse" aria-hidden="true">
              <span className="ng-svc-error__pulse-ring" />
              <span className="ng-svc-error__pulse-dot" />
            </span>
            Service unavailable
          </div>
        </header>

        <section className="ng-svc-error__section">
          <div className="ng-svc-error__card">
            <div className="ng-svc-error__copy ng-svc-error__enter">
              <div className="ng-svc-error__badges">
                <span className="ng-svc-error__badge">
                  {INSTALL_COPY.errorCodeLabel} {code}
                </span>
                <span className="ng-svc-error__support-id">{supportCode}</span>
              </div>

              <h1 className="ng-svc-error__title">{title}</h1>
              <p className="ng-svc-error__body">{body}</p>

              <div className="ng-svc-error__actions">
                <button
                  type="button"
                  className="ng-svc-error__btn ng-svc-error__btn--primary"
                  onClick={retry}
                  disabled={isRetrying}
                >
                  <RefreshCw
                    className={`ng-svc-error__btn-icon${isRetrying ? ' ng-svc-error__spin' : ''}`}
                    strokeWidth={2}
                  />
                  {isRetrying ? 'Reconnecting…' : 'Try again'}
                </button>

                <button
                  type="button"
                  className="ng-svc-error__btn ng-svc-error__btn--secondary"
                  onClick={() => navigate('/login')}
                >
                  <ArrowLeft className="ng-svc-error__btn-icon" />
                  Back to login
                </button>
              </div>
            </div>

            <div className="ng-svc-error__visual ng-svc-error__enter ng-svc-error__enter--delay">
              <span className="ng-svc-error__watermark" aria-hidden="true">
                {code}
              </span>

              <div className="ng-svc-error__visual-inner">
                <div className="ng-svc-error__hero-icon">
                  <CloudOff className="ng-svc-error__cloud" strokeWidth={1.4} />
                  <span className="ng-svc-error__hero-bang">!</span>
                </div>

                <div className="ng-svc-error__link-row">
                  <ServiceNode icon={Database} label="Database" />
                  <div className="ng-svc-error__broken" aria-hidden="true">
                    <span className="ng-svc-error__dash" />
                    <span className="ng-svc-error__x">×</span>
                    <span className="ng-svc-error__dash" />
                  </div>
                  <ServiceNode icon={Server} label="NoGira app" />
                </div>

                <div className="ng-svc-error__tip">
                  <span className="ng-svc-error__tip-dot" />
                  <div>
                    <p className="ng-svc-error__tip-title">Automatic recovery is active</p>
                    <p className="ng-svc-error__tip-body">
                      We will reconnect as soon as the service responds.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <footer className="ng-svc-error__footer">
          <span>No action is required from you.</span>
          <span>
            If the problem continues, share code {supportCode} with support.
          </span>
        </footer>
      </div>
    </main>
  );
}
