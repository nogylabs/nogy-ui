export type ActivityTypeForDefault = {
  id: string;
  name: string;
  usageCount?: number;
};

/** NG-401: most-used wins; ties and zero-usage fall back to name A→Z. */
export function pickDefaultActivityTypeId(types: ActivityTypeForDefault[]): string {
  if (types.length === 0) return '';

  const withUsage = types.filter((t) => (t.usageCount ?? 0) > 0);
  const pool = withUsage.length > 0 ? withUsage : types;

  let best = pool[0];
  for (let i = 1; i < pool.length; i += 1) {
    const t = pool[i];
    if (withUsage.length > 0) {
      const usage = t.usageCount ?? 0;
      const bestUsage = best.usageCount ?? 0;
      if (usage > bestUsage) {
        best = t;
        continue;
      }
      if (usage < bestUsage) continue;
    }
    if (t.name.localeCompare(best.name, undefined, { sensitivity: 'base' }) < 0) {
      best = t;
    }
  }
  return best.id;
}
