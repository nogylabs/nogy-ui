const getBase = () => (window as any)._env_?.REACT_APP_API_BASE_URL || '';

export type ChildValidTransitions = {
  validStatuses: Array<{ id: string; name: string; color?: string; category?: string }>;
  explicitTransitionCount?: number;
};

export async function fetchChildValidTransitions(
  childId: string,
  token: string | null,
): Promise<ChildValidTransitions> {
  const response = await fetch(`${getBase()}/api/activities/${childId}/valid-transitions`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || 'Failed to load status options');
  }
  return {
    validStatuses: data?.validStatuses || [],
    explicitTransitionCount:
      typeof data?.explicitTransitionCount === 'number' ? data.explicitTransitionCount : undefined,
  };
}

export async function patchChildAssignee(
  childId: string,
  assigneeId: string | null,
  token: string | null,
): Promise<any> {
  const response = await fetch(`${getBase()}/api/activities/${childId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ assigneeId }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || 'Failed to update assignee');
  }
  return data;
}

export async function patchChildPriority(
  childId: string,
  priorityOptionId: string | null,
  token: string | null,
): Promise<any> {
  const response = await fetch(`${getBase()}/api/activities/${childId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ priorityOptionId }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || 'Failed to update priority');
  }
  return data;
}

export async function moveChildToStatus(
  childId: string,
  statusId: string,
  token: string | null,
): Promise<any> {
  const response = await fetch(`${getBase()}/api/activities/${childId}/move-to-status`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ statusId }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || 'Failed to update status');
  }
  return data;
}

export function mergeChildActivityRow(prev: any, updated: any): any {
  if (!updated?.id) return prev;
  return {
    ...prev,
    assignee: updated.assignee ?? prev.assignee,
    priorityOption: updated.priorityOption ?? prev.priorityOption,
    currentStatus: updated.currentStatus ?? prev.currentStatus,
    updatedAt: updated.updatedAt ?? prev.updatedAt,
  };
}
