import type { OnboardingWizardStep } from '../components/onboardingWizardTypes';
import { welcomeV1Registry } from '../registry/welcome-v1';

export const ONBOARDING_WIZARD_STEPS = welcomeV1Registry.steps;

export const ONBOARDING_VISUAL_STEPS: { label: string; steps: OnboardingWizardStep[] }[] = [
  { label: 'Profile', steps: ['profile'] },
  { label: 'Background', steps: ['pm-tool'] },
  { label: 'Learn', steps: ['vocab-1', 'vocab-2', 'vocab-3'] },
  { label: 'Tell us', steps: ['understand'] },
  { label: 'Get started', steps: ['tasks'] },
];

export const ONBOARDING_PM_TOOLS = [
  { id: 'jira', label: 'Jira', desc: 'Atlassian project tracker' },
  { id: 'excel', label: 'Excel / Sheets', desc: 'Spreadsheet-based tracking' },
  { id: 'others', label: 'Others', desc: 'Another tool I use' },
  { id: 'none', label: 'None', desc: "I don't use any tool" },
] as const;

export const ONBOARDING_VOCAB_PAGES = [
  {
    step: 'vocab-1' as const,
    badge: 'What is NoGira?',
    title: 'Your work hub, redesigned.',
    desc: 'NoGira is a unified workspace where issues, tasks, docs, and goals come together — built for teams that move fast and think clearly.',
    image: '/onboarding/nogira-onboarding-excel-1.jpg',
    sub: 1,
  },
  {
    step: 'vocab-2' as const,
    badge: 'How you can use it',
    title: 'Plan, track, and ship together.',
    desc: 'Create issues in seconds, organize sprints on a board, set team priorities, and track progress — all without switching tools.',
    image: '/onboarding/nogira-onboarding-excel-2.jpg',
    sub: 2,
  },
  {
    step: 'vocab-3' as const,
    badge: 'Core Features',
    title: 'Everything your team needs.',
    desc: 'Cycles for sprints, roadmaps for strategy, projects for ownership, workflows for automation — and an AI layer that actually helps.',
    image: '/onboarding/nogira-onboarding-excel-3.jpg',
    sub: 3,
  },
];

export const ONBOARDING_USAGE_GOALS = [
  { id: 'track-work', label: 'Track my work' },
  { id: 'plan-team', label: 'Plan my team work' },
  { id: 'configure', label: 'Configure where my team will work' },
  { id: 'manage', label: 'Manage this platform' },
  { id: 'exploring', label: 'Just exploring' },
];

export const ONBOARDING_TEAMS = [
  'Development',
  'IT',
  'Operations',
  'Marketing',
  'Finance',
  'HR',
  'Support',
  'PMO',
  'Other',
];

export type LeftMetaIconKey = 'sparkles' | 'target' | 'book-open' | 'zap' | 'lightbulb';

export const ONBOARDING_LEFT_META: Record<
  string,
  { iconKey: LeftMetaIconKey; heading: string; sub: string }
> = {
  profile: {
    iconKey: 'sparkles',
    heading: 'Welcome to NoGira',
    sub: "Let's get your account ready in just a few steps.",
  },
  'pm-tool': {
    iconKey: 'target',
    heading: 'Personalize your experience',
    sub: "We'll tailor workflows and suggestions to match how you work.",
  },
  understand: {
    iconKey: 'book-open',
    heading: "We're listening",
    sub: 'Your answers shape your onboarding checklist and first-run experience.',
  },
  tasks: {
    iconKey: 'zap',
    heading: "You're ready to go!",
    sub: "Here's a curated checklist to hit the ground running.",
  },
};

/** Learn left-rail blurb — demo copy; Ph2 may branch by Background selection. */
export const ONBOARDING_LEARN_LEFT_META: Record<
  'vocab-1' | 'vocab-2' | 'vocab-3',
  { iconKey: 'lightbulb'; heading: string; sub: string }
> = {
  'vocab-1': {
    iconKey: 'lightbulb',
    heading: 'Discover NoGira',
    sub: 'Workspaces, activities, and boards in one place — a quick tour of how teams organize work.',
  },
  'vocab-2': {
    iconKey: 'lightbulb',
    heading: 'See it in action',
    sub: 'Plan sprints, track status, and collaborate without switching between tools.',
  },
  'vocab-3': {
    iconKey: 'lightbulb',
    heading: 'Built for your workflow',
    sub: 'Roadmaps, boards, and automation — the core surfaces you will use every day.',
  },
};

export const ONBOARDING_PROFILE_COPY = {
  stepLabel: 'Step 1 of 5',
  title: 'Set up your profile',
  subtitle: 'This is how your team will see you in NoGira.',
  photoLabel: 'Profile photo',
  uploadLabel: 'Upload image',
  fullNameLabel: 'Full name',
  fullNamePlaceholder: 'Alex Rivera',
  titleLabel: 'Title / Role',
  titlePlaceholder: 'Product Manager',
};

export const ONBOARDING_BACKGROUND_COPY = {
  stepLabel: 'Step 2 of 5',
  titlePrefix: 'how do you',
  titleSuffix: 'manage your projects?',
  titleFallback: 'How do you manage your projects?',
  subtitle: 'Help us tailor your experience from the start.',
};

export const ONBOARDING_UNDERSTAND_COPY = {
  stepLabel: 'Step 4 of 5',
  title: 'Help us understand you',
  subtitle: "We'll personalize your onboarding based on your answers.",
  goalsPrompt: 'What will you use NoGira for?',
  teamsPrompt: 'Which teams do you work in?',
};

export const ONBOARDING_TASKS_COPY = {
  stepLabel: 'Step 5 of 5 · Getting started',
  titlePrefix: "You're set,",
  titleSuffix: '!',
  subtitle: "Based on your answers, here's your recommended checklist to get the most out of NoGira.",
  footnote:
    'These tasks will appear in your onboarding checklist inside NoGira. You can dismiss or complete them at any time.',
};

export const ONBOARDING_FOOTER_COPY = {
  back: 'Back',
  skip: 'Skip',
  continue: 'Continue',
  goToNoGira: 'Go to NoGira',
};

export const ONBOARDING_REPEAT_INITIAL_STEP: OnboardingWizardStep = welcomeV1Registry.repeatInitialStep;
