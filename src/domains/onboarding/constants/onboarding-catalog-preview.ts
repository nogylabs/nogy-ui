/**
 * NG-712 — read-only preview of default onboarding missions (USER catalog).
 * Keep in sync with titles in:
 * nogira-core/src/platform/seeding/seeds/onboarding-task-catalog.seed.ts → ONBOARDING_TASK_CATALOG
 */
export type OnboardingCatalogPreviewItem = {
  key: string;
  title: string;
};

export const ONBOARDING_CATALOG_PREVIEW: OnboardingCatalogPreviewItem[] = [
  { key: 'NG609_HOME_NAVIGATION', title: 'Explore Home' },
  { key: 'NG609_ACTIVITY_PRACTICE', title: 'Work in one activity' },
  { key: 'NG609_CREATE_DEPARTMENT_WORKSPACE', title: 'Create a Department Workspace' },
  { key: 'NG609_EXPLORE_WORKSPACE', title: 'Explore Your Workspace' },
  { key: 'NG609_WORKSPACE_SETTINGS', title: 'Explore Workspace Settings' },
  { key: 'NG609_UPDATE_PROFILE', title: 'Update Your Profile' },
];
