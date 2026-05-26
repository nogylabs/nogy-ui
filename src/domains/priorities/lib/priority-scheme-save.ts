import type { PriorityOptionRow } from '../components/PriorityOptionsTable';

export type PriorityRemap = { fromOptionId: string; toOptionId: string };

export type PriorityRemovalImpact = {
  id: string;
  name: string;
  color: string | null;
  activityCount: number;
};

export function listRemovedPriorityOptions(
  serverOptions: PriorityOptionRow[],
  draftOptions: PriorityOptionRow[],
): PriorityOptionRow[] {
  const draftIds = new Set(draftOptions.filter((o) => o.id).map((o) => o.id as string));
  return serverOptions.filter((o) => o.id && !draftIds.has(o.id));
}

export async function fetchPriorityOptionUsageCounts(
  base: string,
  usagePath: string,
  optionIds: string[],
  headers: HeadersInit,
): Promise<Map<string, number>> {
  if (!optionIds.length) return new Map();
  const res = await fetch(`${base}${usagePath}`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ optionIds }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.message === 'string' ? data.message : 'Could not load priority usage');
  }
  const usages = (data.usages || []) as Array<{ optionId: string; activityCount: number }>;
  return new Map(usages.map((u) => [u.optionId, u.activityCount]));
}

export function mergeRemovalImpacts(
  removed: PriorityOptionRow[],
  countById: Map<string, number>,
): PriorityRemovalImpact[] {
  return removed
    .filter((o) => o.id && (countById.get(o.id) ?? 0) > 0)
    .map((o) => ({
      id: o.id!,
      name: o.name,
      color: o.color,
      activityCount: countById.get(o.id!) ?? 0,
    }));
}
