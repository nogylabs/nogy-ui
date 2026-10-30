import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { INSTALL_COPY, INSTALL_IMAGES } from '../../content/install-wizard-copy';
import {
  settingsModalInputStyle,
  settingsModalLabelStyle,
} from '../../../../shared/components/settings/SettingsModalFrame';

export default function InstallCredentialsStep({
  fullName,
  email,
  password,
  confirmPassword,
  onChange,
}: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  onChange: (field: 'fullName' | 'email' | 'password' | 'confirmPassword', value: string) => void;
}) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div>
      <img className="ng-install-wizard__hero" src={INSTALL_IMAGES.credentials} alt="" />
      <div style={{ fontSize: 12, fontWeight: 700, color: '#16A34A', marginBottom: 6 }}>
        {INSTALL_COPY.credentialsEyebrow}
      </div>
      <h2 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 700, color: '#111827' }}>
        {INSTALL_COPY.credentialsTitle}
      </h2>
      <p style={{ margin: '0 0 20px', fontSize: 14, color: '#6B7280', lineHeight: 1.5 }}>
        {INSTALL_COPY.credentialsBody}
      </p>

      <label style={settingsModalLabelStyle}>Full name</label>
      <input
        value={fullName}
        onChange={(e) => onChange('fullName', e.target.value)}
        style={{ ...settingsModalInputStyle, marginBottom: 12 }}
        required
      />
      <label style={settingsModalLabelStyle}>Email</label>
      <input
        type="email"
        value={email}
        onChange={(e) => onChange('email', e.target.value)}
        style={{ ...settingsModalInputStyle, marginBottom: 12 }}
        required
      />
      <label style={settingsModalLabelStyle}>Password</label>
      <div style={{ position: 'relative', marginBottom: 12 }}>
        <input
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => onChange('password', e.target.value)}
          style={{ ...settingsModalInputStyle, paddingRight: 40 }}
          minLength={8}
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword((v) => !v)}
          style={eyeBtn}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      <label style={settingsModalLabelStyle}>Confirm password</label>
      <input
        type={showPassword ? 'text' : 'password'}
        value={confirmPassword}
        onChange={(e) => onChange('confirmPassword', e.target.value)}
        style={settingsModalInputStyle}
        minLength={8}
        required
      />
    </div>
  );
}

const eyeBtn: React.CSSProperties = {
  position: 'absolute',
  right: 10,
  top: '50%',
  transform: 'translateY(-50%)',
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: '#6B7280',
  display: 'flex',
};
