export type OnboardingWizardStep =
  | 'profile'
  | 'pm-tool'
  | 'vocab-1'
  | 'vocab-2'
  | 'vocab-3'
  | 'understand'
  | 'tasks';

export type OnboardingProfile = {
  name: string;
  title: string;
  avatarFileId: string | null;
};

export type OnboardingUserPrefs = {
  pmTool: string | null;
  intentKeys: string[];
  departmentKeys: string[];
};

export type OnboardingTaskItem = {
  id: string;
  label: string;
  desc: string;
};

export type OnboardingWizardMode = 'firstRun' | 'repeat';

export type OnboardingFinishPayload = {
  workspaceId: string;
  defaultKanbanBoardId: string | null;
};
