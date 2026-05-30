import type { OnboardingWizardStep } from '../components/onboardingWizardTypes';

export type LearnTrackId = 'excel' | 'jira' | 'none';

export type LearnSlide = {
  step: 'vocab-1' | 'vocab-2' | 'vocab-3';
  badge: string;
  title: string;
  desc: string;
  image: string;
  sub: 1 | 2 | 3;
};

export type LearnLeftMeta = {
  iconKey: 'lightbulb';
  heading: string;
  sub: string;
};

const slide = (
  track: LearnTrackId,
  index: 1 | 2 | 3,
  copy: Omit<LearnSlide, 'step' | 'image' | 'sub'>
): LearnSlide => ({
  step: `vocab-${index}` as LearnSlide['step'],
  sub: index,
  image: `/onboarding/nogira-onboarding-${track}-${index}.jpg`,
  ...copy,
});

export const ONBOARDING_LEARN_TRACKS: Record<
  LearnTrackId,
  { slides: LearnSlide[]; leftMeta: Record<LearnSlide['step'], LearnLeftMeta> }
> = {
  excel: {
    slides: [
      slide('excel', 1, {
        badge: 'What is NoGira?',
        title: 'Your work hub, redesigned.',
        desc: 'NoGira is a unified workspace where issues, tasks, docs, and goals come together — built for teams that move fast and think clearly.',
      }),
      slide('excel', 2, {
        badge: 'How you can use it',
        title: 'Plan, track, and ship together.',
        desc: 'Create issues in seconds, organize sprints on a board, set team priorities, and track progress — all without switching tools.',
      }),
      slide('excel', 3, {
        badge: 'Core Features',
        title: 'Everything your team needs.',
        desc: 'Cycles for sprints, roadmaps for strategy, projects for ownership, workflows for automation — and an AI layer that actually helps.',
      }),
    ],
    leftMeta: {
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
    },
  },
  jira: {
    slides: [
      slide('jira', 1, {
        badge: 'What is NoGira?',
        title: 'Your work hub, redesigned.',
        desc: 'Move from spreadsheet-style tracking to a unified workspace — issues, boards, and workflows in one place.',
      }),
      slide('jira', 2, {
        badge: 'How you can use it',
        title: 'Plan, track, and ship together.',
        desc: 'Create activities in seconds, organize work on a board, and track progress without exporting to another tool.',
      }),
      slide('jira', 3, {
        badge: 'Core Features',
        title: 'Everything your team needs.',
        desc: 'Boards, activity flows, workspaces, and permissions — the core surfaces you will use every day.',
      }),
    ],
    leftMeta: {
      'vocab-1': {
        iconKey: 'lightbulb',
        heading: 'Coming from Jira?',
        sub: 'See how workspaces, activities, and boards map to the way your team already works.',
      },
      'vocab-2': {
        iconKey: 'lightbulb',
        heading: 'See it in action',
        sub: 'Plan sprints, track status, and collaborate on a single board view.',
      },
      'vocab-3': {
        iconKey: 'lightbulb',
        heading: 'Built for your workflow',
        sub: 'Roadmaps, Kanban, and automation — without leaving your desk workspace.',
      },
    },
  },
  none: {
    slides: [
      slide('none', 1, {
        badge: 'What is NoGira?',
        title: 'Your work hub, redesigned.',
        desc: 'NoGira is a unified workspace where work items, docs, and goals come together — built for teams starting fresh.',
      }),
      slide('none', 2, {
        badge: 'How you can use it',
        title: 'Plan, track, and ship together.',
        desc: 'Create activities in seconds, organize work on a board, set priorities, and track progress in one place.',
      }),
      slide('none', 3, {
        badge: 'Core Features',
        title: 'Everything your team needs.',
        desc: 'Workspaces, boards, activity flows, and member permissions — the core surfaces you will use every day.',
      }),
    ],
    leftMeta: {
      'vocab-1': {
        iconKey: 'lightbulb',
        heading: 'Start fresh',
        sub: 'A quick tour of how teams organize work inside a workspace.',
      },
      'vocab-2': {
        iconKey: 'lightbulb',
        heading: 'See it in action',
        sub: 'Plan work, track status, and collaborate without extra tools.',
      },
      'vocab-3': {
        iconKey: 'lightbulb',
        heading: 'Built for your workflow',
        sub: 'Boards and activity flows — the surfaces you will use every day.',
      },
    },
  },
};

export function pmToolToLearnTrack(pmTool: string | null): LearnTrackId {
  if (pmTool === 'jira') return 'jira';
  if (pmTool === 'excel') return 'excel';
  return 'none';
}

export function isLearnStep(step: OnboardingWizardStep): step is LearnSlide['step'] {
  return step === 'vocab-1' || step === 'vocab-2' || step === 'vocab-3';
}
