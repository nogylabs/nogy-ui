import { INSTALL_COPY, INSTALL_IMAGES } from '../../content/install-wizard-copy';
import type { SetupOperation } from '../../api/setup.api';

export default function InstallProgressStep({
  operations,
  connectionLost,
}: {
  operations: SetupOperation[];
  connectionLost?: boolean;
}) {
  return (
    <div>
      <img className="ng-install-wizard__hero" src={INSTALL_IMAGES.progress} alt="" />
      <div style={{ fontSize: 12, fontWeight: 700, color: '#16A34A', marginBottom: 6 }}>
        {INSTALL_COPY.progressEyebrow}
      </div>
      <h2 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 700, color: '#111827' }}>
        {INSTALL_COPY.progressTitle}
      </h2>
      <p style={{ margin: '0 0 16px', fontSize: 14, color: '#6B7280', lineHeight: 1.5 }}>
        {connectionLost
          ? 'Connection to NoGira Core was lost. Retry to resume progress — installation may still be running on the server.'
          : INSTALL_COPY.progressBody}
      </p>
      <div>
        {operations.length === 0 ? (
          <div className="ng-install-wizard__op">
            <div className="ng-install-wizard__op-dot" style={{ background: '#DBEAFE', color: '#1D4ED8' }}>
              …
            </div>
            Starting installation…
          </div>
        ) : (
          operations.map((op, index) => {
            const tone =
              op.status === 'done'
                ? { bg: '#DCFCE7', color: '#15803D', mark: '✓' }
                : op.status === 'running'
                  ? { bg: '#DBEAFE', color: '#1D4ED8', mark: String(index + 1) }
                  : op.status === 'failed'
                    ? { bg: '#FEE2E2', color: '#B91C1C', mark: '!' }
                    : { bg: '#F3F4F6', color: '#6B7280', mark: String(index + 1) };
            return (
              <div key={op.id} className="ng-install-wizard__op">
                <div className="ng-install-wizard__op-dot" style={{ background: tone.bg, color: tone.color }}>
                  {tone.mark}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{op.label}</div>
                  <div style={{ fontSize: 12, color: '#6B7280', textTransform: 'capitalize' }}>{op.status}</div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
