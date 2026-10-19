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
        title: 'Replace scattered spreadsheets with connected workspaces',
        desc: 'Many organisations begin by managing work in spreadsheets. Finance tasks, marketing campaigns, HR onboarding, support requests, and project plans often end up spread across multiple files owned by different teams. As collaboration grows, tracking progress and maintaining consistency becomes harder. Dedicated workspaces bring activities, boards, reports, and documentation together in a shared environment.',
      }),
      slide('excel', 2, {
        badge: 'How you can use it',
        title: 'Replace static project plans with real-time planning and execution',
        desc: 'Project plans often start in spreadsheets where timelines, dependencies, owners, and progress are updated manually. As projects grow, understanding delays and maintaining accurate status becomes increasingly difficult. Interactive planning views provide real-time progress, visible dependencies, and connected activities, helping teams manage delivery from a single source of truth.',
      }),
      slide('excel', 3, {
        badge: 'Core Features',
        title: 'See every detail, update, and decision in a single activity view',
        desc: 'In spreadsheets, information is often scattered across files, emails, chats, and documents. Comments, attachments, status updates, planning dates, and historical changes are difficult to keep together. A dedicated activity view centralises descriptions, comments, attachments, workflow status, transition history, custom fields, planning dates, sub-activities, and hierarchy context, making it easier to understand the complete state of any piece of work.',
      }),
    ],
    leftMeta: {
      'vocab-1': {
        iconKey: 'lightbulb',
        heading: 'Coming from Excel?',
        sub: 'Turn spreadsheets into structured workspaces. Organize activities, boards, reports, and documentation in one place.',
      },
      'vocab-2': {
        iconKey: 'lightbulb',
        heading: 'Managing projects in Excel?',
        sub: 'Move from static spreadsheets to real-time planning. Track dependencies, progress, milestones, and execution in one connected workspace.',
      },
      'vocab-3': {
        iconKey: 'lightbulb',
        heading: 'Tracking work across multiple files?',
        sub: 'Keep descriptions, comments, attachments, workflow history, custom fields, and hierarchy in one activity view.',
      },
    },
  },
  jira: {
    slides: [
      slide('jira', 1, {
        badge: 'What is NoGira?',
        title: 'Connect teams through a shared hierarchy of work',
        desc: 'Many Jira implementations organise work across multiple projects such as PMO, Development, and Platform. While each project has its own hierarchy, projects remain largely independent and cross-project visibility often relies on links, filters, boards, or additional configuration. A hierarchical workspace model allows portfolios, teams, and activities to be connected by design, providing visibility from strategic initiatives down to day-to-day execution while keeping related work organised in a single structure.',
      }),
      slide('jira', 2, {
        badge: 'How you can use it',
        title: 'Make workflows easier to understand and manage',
        desc: 'Jira workflows are powerful but often rely on workflow-specific statuses, limited status categories, and external documentation to explain what each stage means. Teams frequently create similar statuses across multiple workflows and users must learn workflow terminology before understanding the process. Reusable statuses, additional status categories, workflow versioning, and built-in status descriptions help teams understand how work moves through a process while maintaining consistency across projects and departments.',
      }),
      slide('jira', 3, {
        badge: 'Core Features',
        title: 'Deploy where your data lives and connect the AI you choose',
        desc: 'Jira Cloud provides a managed SaaS experience where infrastructure, storage, and platform services are operated by Atlassian. For organisations requiring greater control, a self-hosted architecture provides ownership of infrastructure, data, integrations, and deployment strategy. Components can be distributed across dedicated services while remaining connected through a modular platform design. AI integrations can be selected independently, allowing organisations to connect external providers, local models, or internal AI services according to security, compliance, and operational requirements.',
      }),
    ],
    leftMeta: {
      'vocab-1': {
        iconKey: 'lightbulb',
        heading: 'Coming from Jira?',
        sub: 'Connect portfolios, teams, and activities in a single hierarchy with visibility from strategy to execution.',
      },
      'vocab-2': {
        iconKey: 'lightbulb',
        heading: 'Coming from Jira?',
        sub: 'Use reusable statuses, clearer workflow stages, and visible status descriptions to simplify process management.',
      },
      'vocab-3': {
        iconKey: 'lightbulb',
        heading: 'Need more control?',
        sub: 'Deploy on your own infrastructure, keep ownership of your data, and connect the AI models that fit your organisation.',
      },
    },
  },
  none: {
    slides: [
      slide('none', 1, {
        badge: 'What is NoGira?',
        title: 'Organize work through connected workspaces',
        desc: 'Work is often spread across departments, teams, and initiatives, making it difficult to understand how strategic goals connect to daily execution. Our solution organizes work through hierarchical workspaces that can represent portfolios, departments, teams, products, or operational areas. Activities remain connected within their business context, allowing users to navigate from high-level objectives down to individual tasks while maintaining visibility across the entire organization.',
      }),
      slide('none', 2, {
        badge: 'How you can use it',
        title: 'Keep all activity information in one place',
        desc: 'Every piece of work contains information that teams need to collaborate effectively. Instead of spreading discussions, files, planning details, and status updates across multiple systems, our solution centralizes descriptions, comments, attachments, workflow information, custom fields, planning dates, history, and hierarchy relationships within a single activity. This creates a complete view of work from creation to completion while preserving context and traceability.',
      }),
      slide('none', 3, {
        badge: 'Core Features',
        title: 'Built to scale with teams and organizations',
        desc: 'As organizations grow, they need a platform capable of supporting multiple teams, departments, and work management approaches without losing visibility or structure. Our solution combines hierarchical workspaces, flexible activity types, workflow management, planning views, collaboration tools, and governance capabilities within a unified platform. Teams can start small and expand gradually while maintaining consistency, transparency, and control across the organization.',
      }),
    ],
    leftMeta: {
      'vocab-1': {
        iconKey: 'lightbulb',
        heading: 'How work is organized',
        sub: 'Structure work using connected workspaces that link strategy, teams, and execution in a single hierarchy.',
      },
      'vocab-2': {
        iconKey: 'lightbulb',
        heading: 'The activity as the center of work',
        sub: 'Manage discussions, files, status, planning, history, and work details from a single activity view.',
      },
      'vocab-3': {
        iconKey: 'lightbulb',
        heading: 'Designed for growth',
        sub: 'Support teams, departments, and portfolios with a scalable platform built for long-term growth.',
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
