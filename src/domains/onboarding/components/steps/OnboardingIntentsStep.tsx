import { getCurrentUser } from '../../../../shared/lib/auth';
import type { OnboardingMetaResponse } from '../../api/onboarding.api';
import { ONBOARDING_UNDERSTAND_COPY } from '../../content/onboarding-example.copy';
import { WIZARD_GREEN, WIZARD_GREEN_LIGHT } from '../../content/onboarding-wizard-theme';
import type { OnboardingUserPrefs } from '../onboardingWizardTypes';
import {
  WizardCheckbox,
  wizardStepEyebrowStyle,
  wizardStepStackStyle,
  wizardStepSubtitleStyle,
  wizardStepTitleStyle,
} from '../WizardPrimitives';

type Props = {
  prefs: OnboardingUserPrefs;
  meta: OnboardingMetaResponse | null;
  onChange: (prefs: OnboardingUserPrefs) => void;
};

export default function OnboardingIntentsStep({ prefs, meta, onChange }: Props) {
  const globalRole = getCurrentUser()?.globalRole as string | undefined;
  const canManagePlatform = globalRole === 'ADMIN' || globalRole === 'SYSTEM_ADMIN';

  const intents = (meta?.intents ?? []).filter(
    (intent) => intent.key !== 'MANAGE_PLATFORM' || canManagePlatform
  );
  const departments = meta?.departments ?? [];

  const toggleIntent = (key: string) => {
    const next = prefs.intentKeys.includes(key)
      ? prefs.intentKeys.filter((g) => g !== key)
      : [...prefs.intentKeys, key];
    onChange({ ...prefs, intentKeys: next });
  };

  const toggleDepartment = (key: string) => {
    const next = prefs.departmentKeys.includes(key)
      ? prefs.departmentKeys.filter((t) => t !== key)
      : [...prefs.departmentKeys, key];
    onChange({ ...prefs, departmentKeys: next });
  };

  return (
    <div style={wizardStepStackStyle}>
      <div>
        <span style={wizardStepEyebrowStyle}>{ONBOARDING_UNDERSTAND_COPY.stepLabel}</span>
        <h2 style={wizardStepTitleStyle}>{ONBOARDING_UNDERSTAND_COPY.title}</h2>
        <p style={wizardStepSubtitleStyle}>{ONBOARDING_UNDERSTAND_COPY.subtitle}</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ fontSize: 14, color: '#4B5563' }}>{ONBOARDING_UNDERSTAND_COPY.goalsPrompt}</p>
        {intents.map(({ key, label }) => {
          const active = prefs.intentKeys.includes(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleIntent(key)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '12px 16px',
                borderRadius: 8,
                border: `1.5px solid ${active ? WIZARD_GREEN : '#E5E7EB'}`,
                background: active ? WIZARD_GREEN_LIGHT : '#FAFAFA',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <WizardCheckbox checked={active} />
              <span style={{ fontSize: 14, color: '#374151' }}>{label}</span>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ fontSize: 14, color: '#4B5563' }}>{ONBOARDING_UNDERSTAND_COPY.teamsPrompt}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {departments.map(({ key, label }) => {
            const active = prefs.departmentKeys.includes(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleDepartment(key)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontSize: 14,
                  border: `1.5px solid ${active ? WIZARD_GREEN : '#E5E7EB'}`,
                  background: active ? WIZARD_GREEN_LIGHT : '#fff',
                  color: active ? WIZARD_GREEN : '#6B7280',
                  cursor: 'pointer',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
