import { Zap } from 'lucide-react';
import { ONBOARDING_VISUAL_STEPS } from '../content/onboarding-example.copy';
import { WIZARD_BLACK, WIZARD_GREEN } from '../content/onboarding-wizard-theme';
import type { OnboardingWizardStep } from './onboardingWizardTypes';

type Props = {
  step: OnboardingWizardStep;
};

export default function OnboardingWizardMobileHeader({ step }: Props) {
  const visualIndex = ONBOARDING_VISUAL_STEPS.findIndex((vs) => vs.steps.includes(step));
  const total = ONBOARDING_VISUAL_STEPS.length;

  return (
    <div
      className="ng-onboarding-wizard__mobile-header"
      style={{
        display: 'none',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 20px',
        borderBottom: '1px solid #F3F4F6',
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: 8,
            background: WIZARD_BLACK,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Zap size={14} style={{ color: 'var(--ng-primary-fg, #fff)' }} />
        </div>
        <span style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>NoGira</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} aria-label={`Step ${visualIndex + 1} of ${total}`}>
        {ONBOARDING_VISUAL_STEPS.map((vs, i) => (
          <div
            key={vs.label}
            style={{
              width: i === visualIndex ? 16 : 6,
              height: 6,
              borderRadius: 999,
              background: i <= visualIndex ? WIZARD_GREEN : '#E5E7EB',
              transition: 'width 0.3s ease',
            }}
          />
        ))}
      </div>
    </div>
  );
}
