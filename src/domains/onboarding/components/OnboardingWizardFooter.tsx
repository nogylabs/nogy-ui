import { ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import { ONBOARDING_FOOTER_COPY } from '../content/onboarding-example.copy';
import { wizardPrimaryButtonStyle } from '../content/onboarding-wizard-theme';

type Props = {
  isFirst: boolean;
  isLast: boolean;
  canProceed: boolean;
  showSkip?: boolean;
  onBack: () => void;
  onSkip: () => void;
  onContinue: () => void;
  className?: string;
};

export default function OnboardingWizardFooter({
  isFirst,
  isLast,
  canProceed,
  showSkip = false,
  onBack,
  onSkip,
  onContinue,
  className,
}: Props) {
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '20px 48px',
        borderTop: '1px solid #F3F4F6',
      }}
    >
      <ActionButton
        text={ONBOARDING_FOOTER_COPY.back}
        icon={ChevronLeft}
        color="gray"
        size="md"
        enabled={!isFirst}
        onClick={onBack}
        style={{ border: 'none', background: 'transparent', color: '#6B7280' }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {!isLast && showSkip ? (
          <button
            type="button"
            onClick={onSkip}
            style={{
              fontSize: 14,
              color: '#9CA3AF',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '8px 4px',
            }}
          >
            {ONBOARDING_FOOTER_COPY.skip}
          </button>
        ) : null}
        <ActionButton
          text={isLast ? ONBOARDING_FOOTER_COPY.goToNoGira : ONBOARDING_FOOTER_COPY.continue}
          trailingIcon={isLast ? Zap : ChevronRight}
          color="black"
          size="md"
          enabled={canProceed}
          onClick={onContinue}
          style={wizardPrimaryButtonStyle}
        />
      </div>
    </div>
  );
}
