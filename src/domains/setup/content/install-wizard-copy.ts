export const INSTALL_IMAGES = {
  welcome: '/install/nogira-install-welcome-1.jpg',
  credentials: '/install/nogira-install-credentials-1.jpg',
  progress: '/install/nogira-install-progress-1.jpg',
  complete: '/install/nogira-install-complete-1.jpg',
} as const;

export type InstallWizardStage = 'welcome' | 'credentials' | 'progress' | 'complete' | 'database';

export const INSTALL_LEFT_STEPS: { key: InstallWizardStage; label: string; numbered: boolean }[] = [
  { key: 'welcome', label: 'Welcome', numbered: false },
  { key: 'credentials', label: 'Administrator', numbered: true },
  { key: 'progress', label: 'Installing', numbered: true },
  { key: 'complete', label: 'Ready', numbered: false },
];

export const INSTALL_COPY = {
  welcomeEyebrow: 'Welcome to NoGira',
  welcomeTitle: 'Install NoGira Community Edition',
  welcomeBody:
    'This wizard creates the first administrator and finishes instance setup. Enter the installation token from your Core container logs to continue.',
  credentialsEyebrow: 'Step 1',
  credentialsTitle: 'Administrator credentials',
  credentialsBody: 'These credentials will be used to sign in after installation completes.',
  progressEyebrow: 'Step 2',
  progressTitle: 'Installing NoGira',
  progressBody: 'Core is configuring your instance. You can close this window — installation continues on the server.',
  completeEyebrow: 'Done',
  completeTitle: 'NoGira is ready!',
  completeBody: 'Installation finished successfully. Sign in with the administrator account you just created.',
  configuringTitle: 'NoGira is being configured',
  configuringBody: 'The instance administrator is currently completing the installation.',
  unavailableTitle: 'We dropped a connection.',
  unavailableBody:
    'NoGira cannot reach a core service right now. Your work is safe; the app just needs a moment to reconnect the dots.',
  databaseUnavailableTitle: 'We dropped a connection.',
  databaseUnavailableBody:
    'NoGira Core is running, but the database cannot be reached right now. Your work is safe; try again when PostgreSQL is available.',
  errorCodeLabel: 'Error',
  defaultErrorCode: '503',
  coreSupportCode: 'NGR-SVC-01',
  databaseSupportCode: 'NGR-DB-01',
};
