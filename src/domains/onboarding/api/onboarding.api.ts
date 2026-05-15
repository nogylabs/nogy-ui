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
  catalogVersion: number;
  completedFirstRunAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OnboardingStatusResponse = {
  profile: OnboardingProfileDto | null;
  needsFirstRun: boolean;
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
  /** Preset space Kanban from `seedOnboardingDeskSpaceKanbanBoard` (`{slug} Kanban`). */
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

export async function putOnboardingProfile(body: {
  intentKeys: string[];
  departmentKeys: string[];
}): Promise<{ profile: OnboardingProfileDto }> {
  const res = await fetch(`${apiBase()}/api/onboarding/profile`, {
    method: 'PUT',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any).error || 'Failed to save profile');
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
    throw new Error((err as any).error || 'Provisioning failed');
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
