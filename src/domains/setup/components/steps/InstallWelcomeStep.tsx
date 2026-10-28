import { INSTALL_COPY, INSTALL_IMAGES } from '../../content/install-wizard-copy';
import {
  settingsModalInputStyle,
  settingsModalLabelStyle,
} from '../../../../shared/components/settings/SettingsModalFrame';

export default function InstallWelcomeStep({
  token,
  onTokenChange,
}: {
  token: string;
  onTokenChange: (value: string) => void;
}) {
  return (
    <div>
      <img className="ng-install-wizard__hero" src={INSTALL_IMAGES.welcome} alt="" />
      <div style={{ fontSize: 12, fontWeight: 700, color: '#16A34A', marginBottom: 6 }}>
        {INSTALL_COPY.welcomeEyebrow}
      </div>
      <h2 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 700, color: '#111827' }}>
        {INSTALL_COPY.welcomeTitle}
      </h2>
      <p style={{ margin: '0 0 20px', fontSize: 14, color: '#6B7280', lineHeight: 1.5 }}>
        {INSTALL_COPY.welcomeBody}
      </p>
      <label style={settingsModalLabelStyle}>Installation token</label>
      <input
        value={token}
        onChange={(e) => onTokenChange(e.target.value)}
        placeholder="Paste token from Core logs"
        style={settingsModalInputStyle}
        autoComplete="off"
        spellCheck={false}
      />
    </div>
  );
}
