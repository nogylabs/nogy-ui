import type { OnboardingWizardStep } from '../components/onboardingWizardTypes';
import { WELCOME_WIZARD_REGISTRY_ID } from '../engine/parse-wizard-registry-id';

export const WELCOME_V1_STEPS: OnboardingWizardStep[] = [
  'profile',
  'pm-tool',
  'vocab-1',
  'vocab-2',
  'vocab-3',
  'understand',
  'tasks',
];

export const WELCOME_V1_REPEAT_INITIAL_STEP: OnboardingWizardStep = 'understand';

export const welcomeV1Registry = {
  registryId: WELCOME_WIZARD_REGISTRY_ID,
  wizardKey: 'welcome',
  wizardVersion: 1,
  steps: WELCOME_V1_STEPS,
  repeatInitialStep: WELCOME_V1_REPEAT_INITIAL_STEP,
  canProceed(step: OnboardingWizardStep, ctx: { name: string; pmTool: string | null; intentKeys: string[] }): boolean {
    if (step === 'profile') return ctx.name.trim().length > 0;
    if (step === 'pm-tool') return ctx.pmTool !== null;
    if (step === 'understand') return ctx.intentKeys.length > 0;
    return true;
  },
};
