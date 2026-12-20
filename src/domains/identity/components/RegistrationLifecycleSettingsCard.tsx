import { Link } from 'react-router-dom';
import { isSmtpDeliveryActive } from '../../../shared/lib/smtpReady';
import {
  cardBodyStyle,
  cardHeaderStyle,
  cardShellStyle,
  cardSubtitleStyle,
  cardTitleStyle,
  inputStyle,
} from './settings/settingsCardStyles';
import SettingsToggleRow from '../../../shared/components/settings/SettingsToggleRow';
import OnboardingCatalogPreviewList from './settings/OnboardingCatalogPreviewList';

type RegistrationLifecycleSettingsCardProps = {
  customerSelfRegistrationEnabled:boolean;
  onToggleCustomer:(enabled:boolean)=>void;
  userSelfRegistrationEnabled: boolean;
  smtpEnabled: boolean;
  expirationDays: number;
  allowAccountDeletion: boolean;
  allowUserArchiving: boolean;
  allowUserAnonymization: boolean;
  enableOnboardingWizard: boolean;
  isReadOnly: boolean;
  onToggleRegistration: (enabled: boolean) => void;
  onExpirationChange: (days: number) => void;
  onExpirationBlur: () => void;
  onToggleGeneral: (field: GeneralToggleField, enabled: boolean) => void;
};

export type GeneralToggleField =
  | 'allowAccountDeletion'
  | 'allowUserArchiving'
  | 'allowUserAnonymization'
  | 'enableOnboardingWizard';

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

export default function RegistrationLifecycleSettingsCard({
  customerSelfRegistrationEnabled,onToggleCustomer,
  userSelfRegistrationEnabled,
  smtpEnabled,
  expirationDays,
  allowAccountDeletion,
  allowUserArchiving,
  allowUserAnonymization,
  enableOnboardingWizard,
  isReadOnly,
  onToggleRegistration,
  onExpirationChange,
  onExpirationBlur,
  onToggleGeneral,
}: RegistrationLifecycleSettingsCardProps) {
  const smtpDeliveryActive = isSmtpDeliveryActive(smtpEnabled);
  const canEnableSelfReg = smtpDeliveryActive && !isReadOnly;

  return (
    <div style={cardShellStyle}>
      <div style={cardHeaderStyle}>
        <div style={cardTitleStyle}>Registration &amp; user lifecycle</div>
        <div style={cardSubtitleStyle}>
          Self-registration, access requests, account lifecycle permissions, and onboarding wizard.
        </div>
      </div>
      <div style={cardBodyStyle}>
        {!smtpDeliveryActive ? (
          <div style={warnStyle}>
            <strong>Email delivery required.</strong> Self-registration cannot be enabled until SMTP is configured and{' '}
            <strong>email delivery is active</strong>.
            <div style={{ marginTop: 10 }}>
              <Link to="/settings/notifications" style={{ fontWeight: 600, color: '#B54708' }}>
                Open notifications &amp; email →
              </Link>
            </div>
          </div>
        ) : null}

        <SettingsToggleRow
          title="User self-registration"
          description="When enabled, users register at /register. When disabled, they submit an access request for admin approval."
          enabled={userSelfRegistrationEnabled}
          isReadOnly={isReadOnly}
          disabled={!userSelfRegistrationEnabled && !canEnableSelfReg}
          disabledTitle="Enable email delivery (SMTP) before enabling self-registration"
          onToggle={(v) => {
            if (!v || canEnableSelfReg) onToggleRegistration(v);
          }}
        />

        <SettingsToggleRow title="Customer self-registration" disabled={!customerSelfRegistrationEnabled && !canEnableSelfReg}
          description="Customers can register directly on Support portals. This does not give them access to the internal application."
          enabled={customerSelfRegistrationEnabled} isReadOnly={isReadOnly} onToggle={onToggleCustomer}/>
        {!userSelfRegistrationEnabled ? (
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 8 }}>
              Access request expiration (days)
            </label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="number"
                min={1}
                max={365}
                value={expirationDays}
                disabled={isReadOnly}
                onChange={(e) => {
                  const value = parseInt(e.target.value, 10);
                  if (!Number.isNaN(value)) onExpirationChange(value);
                }}
                onBlur={onExpirationBlur}
                style={{ ...inputStyle, width: 100, flex: 'none' }}
              />
              <span style={{ fontSize: 13, color: '#667085' }}>days until pending requests expire</span>
            </div>
          </div>
        ) : null}

        <div style={{ borderTop: '1px solid #EAECF0', paddingTop: 8, marginTop: 8 }}>
          <SettingsToggleRow
            title="Enable onboarding wizard"
            description="When enabled, new users see the first-login wizard. When disabled, missions are still created but users are not forced through the wizard UI."
            enabled={enableOnboardingWizard}
            isReadOnly={isReadOnly}
            onToggle={(v) => onToggleGeneral('enableOnboardingWizard', v)}
          />
          {!enableOnboardingWizard ? <OnboardingCatalogPreviewList /> : null}

          <SettingsToggleRow
            title="Allow account deletion"
            description="Lets users permanently delete their own account from Manage Account when permitted."
            enabled={allowAccountDeletion}
            isReadOnly={isReadOnly}
            onToggle={(v) => onToggleGeneral('allowAccountDeletion', v)}
          />
          <SettingsToggleRow
            title="Allow user archiving"
            description="Lets system administrators archive users (disable login without removing data)."
            enabled={allowUserArchiving}
            isReadOnly={isReadOnly}
            onToggle={(v) => onToggleGeneral('allowUserArchiving', v)}
          />
          <SettingsToggleRow
            title="Allow user anonymization"
            description="Lets system administrators anonymize users (irreversible PII removal)."
            enabled={allowUserAnonymization}
            isReadOnly={isReadOnly}
            onToggle={(v) => onToggleGeneral('allowUserAnonymization', v)}
          />
        </div>
      </div>
    </div>
  );
}
