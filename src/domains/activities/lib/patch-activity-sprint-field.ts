import type { SprintFieldChangePayload, SprintFieldValue } from '../components/SprintFieldSelector';

export async function patchActivitySprintField(
  base: string,
  activityId: string,
  payload: SprintFieldChangePayload,
  token: string | null,
): Promise<{ ok: boolean; value?: SprintFieldValue; error?: string }> {
  const response = await fetch(`${base}/api/activities/${activityId}/sprint-memberships`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    return { ok: false, error: (data && (data.error || data.message)) || 'Failed to update sprints' };
  }
  return { ok: true, value: data?.value as SprintFieldValue | undefined };
}
