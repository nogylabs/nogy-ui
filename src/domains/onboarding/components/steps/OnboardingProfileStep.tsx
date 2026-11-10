import ProfileAvatarPicker from '../../../../shared/components/ProfileAvatarPicker';
import { getCurrentUser } from '../../../../shared/lib/auth';
import { ONBOARDING_PROFILE_COPY } from '../../content/onboarding-example.copy';
import { WIZARD_GREEN } from '../../content/onboarding-wizard-theme';
import type { OnboardingProfile } from '../onboardingWizardTypes';
import {
  wizardStepEyebrowStyle,
  wizardStepStackStyle,
  wizardStepSubtitleStyle,
  wizardStepTitleStyle,
} from '../WizardPrimitives';

type Props = {
  profile: OnboardingProfile;
  onChange: (profile: OnboardingProfile) => void;
};

export default function OnboardingProfileStep({ profile, onChange }: Props) {
  const user = getCurrentUser();

  return (
    <div style={wizardStepStackStyle}>
      <div>
        <span style={wizardStepEyebrowStyle}>{ONBOARDING_PROFILE_COPY.stepLabel}</span>
        <h2 style={wizardStepTitleStyle}>{ONBOARDING_PROFILE_COPY.title}</h2>
        <p style={wizardStepSubtitleStyle}>{ONBOARDING_PROFILE_COPY.subtitle}</p>
      </div>

      {user?.id ? (
        <ProfileAvatarPicker
          userId={user.id}
          avatarFileId={profile.avatarFileId}
          fullName={profile.name}
          uploadLabel={ONBOARDING_PROFILE_COPY.uploadLabel}
          photoLabel={ONBOARDING_PROFILE_COPY.photoLabel}
          onAvatarFileIdChange={(avatarFileId) => onChange({ ...profile, avatarFileId })}
        />
      ) : null}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {(
          [
            {
              label: ONBOARDING_PROFILE_COPY.fullNameLabel,
              key: 'name' as const,
              placeholder: ONBOARDING_PROFILE_COPY.fullNamePlaceholder,
            },
            {
              label: ONBOARDING_PROFILE_COPY.titleLabel,
              key: 'title' as const,
              placeholder: ONBOARDING_PROFILE_COPY.titlePlaceholder,
            },
          ] as const
        ).map(({ label, key, placeholder }) => (
          <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 14, color: '#4B5563' }}>{label}</label>
            <input
              value={profile[key]}
              onChange={(e) => onChange({ ...profile, [key]: e.target.value })}
              placeholder={placeholder}
              style={{
                width: '100%',
                background: 'var(--ng-surface-panel, #fff)',
                border: '1px solid #E5E7EB',
                borderRadius: 8,
                padding: '10px 14px',
                fontSize: 14,
                color: '#111827',
              }}
              onFocus={(e) => {
                e.target.style.borderColor = WIZARD_GREEN;
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#E5E7EB';
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
