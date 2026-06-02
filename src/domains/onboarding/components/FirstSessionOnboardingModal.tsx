import OnboardingWizardShell, { type OnboardingWizardShellProps } from './OnboardingWizardShell';

export type FirstSessionOnboardingModalProps = OnboardingWizardShellProps;

export default function FirstSessionOnboardingModal(props: FirstSessionOnboardingModalProps) {
  return <OnboardingWizardShell {...props} />;
}
