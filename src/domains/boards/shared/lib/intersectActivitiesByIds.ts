/** NG-605-P2: intersect loaded board cards with Activity FTS id set. */
export function intersectActivitiesByIds<T extends { id: string }>(
  activities: T[],
  ftsIdSet: Set<string> | null,
): T[] {
  if (!ftsIdSet) return activities;
  return activities.filter((a) => ftsIdSet.has(a.id));
}
