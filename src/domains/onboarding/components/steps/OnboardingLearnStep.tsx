import { resolveLearnSlide } from '../../engine/resolve-learn-pages';
import { WIZARD_GREEN } from '../../content/onboarding-wizard-theme';
import type { OnboardingWizardStep } from '../onboardingWizardTypes';
import { wizardStepEyebrowStyle, wizardStepStackStyle, wizardStepSubtitleStyle, wizardStepTitleStyle } from '../WizardPrimitives';

type Props = {
  step: OnboardingWizardStep;
  pmTool: string | null;
};

export default function OnboardingLearnStep({ step, pmTool }: Props) {
  const vocab =
    step === 'vocab-1' || step === 'vocab-2' || step === 'vocab-3'
      ? resolveLearnSlide(pmTool, step)
      : undefined;
  if (!vocab) return null;

  return (
    <div style={{ ...wizardStepStackStyle, gap: 0 }}>
      <div className="ng-onboarding-wizard__learn-image-wrap" style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', marginBottom: 24 }}>
        <img
          src={vocab.image}
          alt={vocab.badge}
          style={{ width: '100%', height: 'auto', display: 'block', objectFit: 'contain' }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 12,
            left: 16,
            right: 16,
            display: 'flex',
            gap: 6,
          }}
        >
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 999,
                background: i === vocab.sub ? WIZARD_GREEN : '#D1FAE5',
              }}
            />
          ))}
        </div>
      </div>

      <span style={wizardStepEyebrowStyle}>Step 3 · {vocab.sub} of 3</span>
      <h2 style={wizardStepTitleStyle}>{vocab.title}</h2>
      <p style={{ ...wizardStepSubtitleStyle, marginTop: 12, lineHeight: 1.6 }}>{vocab.desc}</p>
    </div>
  );
}
