type RegistrationSectionProps = {
  selfRegistrationEnabled: boolean;
  expirationDays: number;
  isReadOnly: boolean;
  onToggleRegistration: (enabled: boolean) => void;
  onExpirationChange: (days: number) => void;
  onExpirationBlur: () => void;
};

export default function RegistrationSection({
  selfRegistrationEnabled,
  expirationDays,
  isReadOnly,
  onToggleRegistration,
  onExpirationChange,
  onExpirationBlur,
}: RegistrationSectionProps) {
  return (
    <div style={sectionStyle}>
      <h3 style={sectionTitleStyle}>Registration Settings</h3>
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 24 }}>
        Control whether users can self-register or must request access.
      </p>

      <div style={{ marginBottom: 24 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={selfRegistrationEnabled}
            disabled={isReadOnly}
            onChange={(e) => onToggleRegistration(e.target.checked)}
            style={{ width: 18, height: 18, cursor: 'pointer' }}
          />
          <span style={{ fontSize: 14, fontWeight: 500 }}>Enable Self-Registration</span>
        </label>
        <p style={{ fontSize: 13, color: '#667085', marginTop: 8, marginLeft: 30 }}>
          When enabled, users can create accounts directly. When disabled, users must request access.
        </p>
      </div>

      {!selfRegistrationEnabled && (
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
                const value = parseInt(e.target.value);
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

const sectionStyle: React.CSSProperties = { marginBottom: 32, padding: 20, border: '1px solid #EAECF0', borderRadius: 12, background: '#fff' };
const sectionTitleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 600, marginBottom: 16, color: '#344054' };
