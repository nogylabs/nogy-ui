import { INSTALL_COPY, INSTALL_IMAGES } from '../../content/install-wizard-copy';

export default function InstallCompleteStep() {
  return (
    <div>
      <img className="ng-install-wizard__hero" src={INSTALL_IMAGES.complete} alt="" />
      <div style={{ fontSize: 12, fontWeight: 700, color: '#16A34A', marginBottom: 6 }}>
        {INSTALL_COPY.completeEyebrow}
      </div>
      <h2 style={{ margin: '0 0 8px', fontSize: 28, fontWeight: 700, color: '#111827' }}>
        {INSTALL_COPY.completeTitle}
      </h2>
      <p style={{ margin: 0, fontSize: 14, color: '#6B7280', lineHeight: 1.5 }}>
        {INSTALL_COPY.completeBody}
      </p>
    </div>
  );
}
