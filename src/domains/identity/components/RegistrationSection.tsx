import { Link } from 'react-router-dom';
import { ToggleLeft, ToggleRight } from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import { isSmtpDeliveryActive } from '../../../shared/lib/smtpReady';

type RegistrationSectionProps = {
  userSelfRegistrationEnabled: boolean;
  smtpEnabled: boolean;
  expirationDays: number;
  isReadOnly: boolean;
  onToggleRegistration: (enabled: boolean) => void;
  onExpirationChange: (days: number) => void;
  onExpirationBlur: () => void;
};

const sectionStyle: React.CSSProperties = {
  marginBottom: 32,
  padding: 20,
  border: '1px solid #EAECF0',
  borderRadius: 12,
  background: 'var(--ng-surface-panel, #fff)',
};
const sectionTitleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 600, marginBottom: 16, color: '#344054' };
const toggleRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 16,
  flexWrap: 'wrap',
  gap: 12,
};
const warnStyle: React.CSSProperties = {
  background: '#FFFAEB',
  border: '1px solid #FEC84B',
  color: '#B54708',
  padding: 14,
  borderRadius: 8,
  marginBottom: 16,
  fontSize: 14,
  lineHeight: 1.5,
};

export default function RegistrationSection({
  userSelfRegistrationEnabled,
  smtpEnabled,
  expirationDays,
  isReadOnly,
  onToggleRegistration,
  onExpirationChange,
  onExpirationBlur,
}: RegistrationSectionProps) {
  const smtpDeliveryActive = isSmtpDeliveryActive(smtpEnabled);
  const canEnableSelfReg = smtpDeliveryActive && !isReadOnly;

  return (
    <div style={sectionStyle}>
      <h3 style={sectionTitleStyle}>Registration Settings</h3>
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 24 }}>
        Control whether users can self-register or must request access.
      </p>

      {!smtpDeliveryActive ? (
        <div style={warnStyle}>
          <strong>Email delivery required.</strong> Self-registration cannot be enabled until SMTP is configured and{' '}
          <strong>email delivery is active</strong> (test your SMTP connection on the notifications page, then turn
          delivery on).
          <div style={{ marginTop: 10 }}>
            <Link to="/settings/notifications" style={{ fontWeight: 600, color: '#B54708' }}>
              Open notifications &amp; email →
            </Link>
          </div>
        </div>
      ) : null}

      <div style={toggleRowStyle}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>Enable self-registration</div>
          <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
            When enabled, users create accounts at /register with email and password. When disabled, they submit an
            access request for admin approval.
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {userSelfRegistrationEnabled ? (
            <ActionIconButton
              icon={ToggleRight}
              onClick={() => onToggleRegistration(false)}
              title="Disable self-registration"
              color="#10B981"
              disabled={isReadOnly}
            />
          ) : (
            <ActionIconButton
              icon={ToggleLeft}
              onClick={() => canEnableSelfReg && onToggleRegistration(true)}
              title={
                smtpDeliveryActive
                  ? 'Enable self-registration'
                  : 'Enable email delivery (SMTP) before enabling self-registration'
              }
              disabled={!canEnableSelfReg}
            />
          )}
        </div>
      </div>

      {!userSelfRegistrationEnabled && (
        <div style={{ marginTop: 16 }}>
          <label style={{ display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 8 }}>
            Access Request Expiration (days)
          </label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="number"
              min="1"
              max="365"
              value={expirationDays}
              disabled={isReadOnly}
              onChange={(e) => {
                const value = parseInt(e.target.value, 10);
                if (!isNaN(value) && value >= 1 && value <= 365) {
                  onExpirationChange(value);
                }
              }}
              onBlur={onExpirationBlur}
              style={{
                width: 100,
                padding: '8px 12px',
                border: '1px solid #d1d5db',
                borderRadius: 6,
                fontSize: 14,
              }}
            />
            <span style={{ fontSize: 13, color: '#667085' }}>
              Access requests will expire after {expirationDays} days if not reviewed.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
