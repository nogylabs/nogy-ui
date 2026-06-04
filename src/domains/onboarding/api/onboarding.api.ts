const apiBase = () => (window as any)._env_?.REACT_APP_API_BASE_URL || '';

export type OnboardingIntentMeta = { key: string; label: string };
export type OnboardingDepartmentMeta = { key: string; label: string };

export type OnboardingMetaResponse = {
  intents: OnboardingIntentMeta[];
  departments: OnboardingDepartmentMeta[];
};

export type OnboardingProfileDto = {
  id: string;
  userId: string;
  intentKeys: string[];
  departmentKeys: string[];
  priorPmTool?: string | null;
  catalogVersion: number;
  completedFirstRunAt: string | null;
  onboardingFirstRunRedirectedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OnboardingStatusResponse = {
  profile: OnboardingProfileDto | null;
  needsFirstRun: boolean;
};

export type OnboardingWizardDto = {
  id: string;
  userId: string;
  wizardKey: string;
  wizardVersion: number;
  status: string;
  currentStepKey: string | null;
  contextJson: Record<string, unknown> | null;
  startedAt: string | null;
  completedAt: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OnboardingWizardResponse = {
  registryId: string;
  wizardKey: string;
  wizardVersion: number;
  wizard: OnboardingWizardDto | null;
};

export type ProvisionItemDto = {
  title: string;
  activityId?: string;
  onboardingCatalogKey: string;
  onboardingCatalogVersion?: number;
  state: 'created' | 'skipped_open' | 'skipped_done_policy';
};

export type ProvisionResponse = {
  workspaceId: string;
  items: ProvisionItemDto[];
  defaultKanbanBoardId: string | null;
};

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export async function fetchOnboardingMeta(): Promise<OnboardingMetaResponse> {
  const res = await fetch(`${apiBase()}/api/onboarding/meta`, { headers: authHeaders(), credentials: 'include' });
  if (!res.ok) throw new Error('Failed to load onboarding meta');
  return res.json();
}

export async function fetchOnboardingStatus(): Promise<OnboardingStatusResponse> {
  const res = await fetch(`${apiBase()}/api/onboarding/status`, { headers: authHeaders(), credentials: 'include' });
  if (!res.ok) throw new Error('Failed to load onboarding status');
  return res.json();
}

export async function fetchOnboardingWizard(registryId: string): Promise<OnboardingWizardResponse> {
  const res = await fetch(`${apiBase()}/api/onboarding/wizards/${encodeURIComponent(registryId)}`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to load wizard progress');
  return res.json();
}

export async function putOnboardingWizardProgress(
  registryId: string,
  body: { currentStepKey?: string | null; status?: string; contextJson?: Record<string, unknown> | null }
): Promise<{ wizard: OnboardingWizardDto }> {
  const res = await fetch(`${apiBase()}/api/onboarding/wizards/${encodeURIComponent(registryId)}`, {
    method: 'PUT',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Failed to save wizard progress');
  }
  return res.json();
}

export async function postCompleteOnboardingWizard(registryId: string): Promise<void> {
  const res = await fetch(`${apiBase()}/api/onboarding/wizards/${encodeURIComponent(registryId)}/complete`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to complete wizard');
}

export async function putOnboardingProfile(body: {
  intentKeys?: string[];
  departmentKeys?: string[];
  priorPmTool?: string | null;
}): Promise<{ profile: OnboardingProfileDto }> {
  const res = await fetch(`${apiBase()}/api/onboarding/profile`, {
    method: 'PUT',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Failed to save profile');
  }
  return res.json();
}

export async function postProvisionOnboardingTasks(): Promise<ProvisionResponse> {
  const res = await fetch(`${apiBase()}/api/onboarding/provision-tasks`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    credentials: 'include',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Provisioning failed');
  }
  return res.json();
}

export async function postCompleteOnboardingFirstRun(): Promise<void> {
  const res = await fetch(`${apiBase()}/api/onboarding/complete-first-run`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to complete onboarding');
}

export type WizardOffBootstrapResponse = {
  skipped: boolean;
  reason?: string;
  workspaceId?: string;
  defaultKanbanBoardId?: string | null;
  onboardingFirstRunRedirected?: boolean;
};

export async function postWizardOffBootstrap(): Promise<WizardOffBootstrapResponse> {
  const res = await fetch(`${apiBase()}/api/onboarding/wizard-off-bootstrap`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    credentials: 'include',
  });
  const data = (await res.json().catch(() => ({}))) as WizardOffBootstrapResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Wizard-off onboarding bootstrap failed');
  }
  return data;
}

export async function postMarkFirstRunRedirected(): Promise<void> {
  const res = await fetch(`${apiBase()}/api/onboarding/mark-first-run-redirected`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    credentials: 'include',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Failed to record onboarding redirect');
  }
}

export async function patchCurrentUserProfile(body: { fullName?: string }): Promise<void> {
  const res = await fetch(`${apiBase()}/api/auth/me`, {
    method: 'PATCH',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { message?: string; error?: string }).message || (err as { error?: string }).error || 'Failed to save profile');
  }
}
