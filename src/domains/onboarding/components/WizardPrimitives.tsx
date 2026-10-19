import { Check } from 'lucide-react';
import { WIZARD_GREEN, WIZARD_GREEN_LIGHT } from '../content/onboarding-wizard-theme';

export function WizardGreenCheck({ size = 12 }: { size?: number }) {
  return (
    <div
      style={{
        width: size + 6,
        height: size + 6,
        borderRadius: '50%',
        background: WIZARD_GREEN_LIGHT,
        border: `1.5px solid ${WIZARD_GREEN}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <Check size={size} style={{ color: WIZARD_GREEN }} />
    </div>
  );
}

export function WizardCheckbox({ checked }: { checked: boolean }) {
  return (
    <div
      style={{
        width: 18,
        height: 18,
        borderRadius: 4,
        background: checked ? WIZARD_GREEN_LIGHT : '#fff',
        border: `1.5px solid ${checked ? WIZARD_GREEN : '#D1D5DB'}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {checked ? <Check size={11} style={{ color: WIZARD_GREEN }} /> : null}
    </div>
  );
}

export const wizardStepEyebrowStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#9CA3AF',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
};

export const wizardStepTitleStyle: React.CSSProperties = {
  marginTop: 8,
  fontSize: 24,
  fontWeight: 600,
  color: '#111827',
};

export const wizardStepSubtitleStyle: React.CSSProperties = {
  marginTop: 4,
  fontSize: 14,
  color: '#6B7280',
};

export const wizardStepStackStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 28,
};
