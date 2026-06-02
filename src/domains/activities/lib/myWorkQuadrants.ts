export type ActivityStatusCategoryKey = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';

export type MyWorkQuadrantId = 'needsAttention' | 'activeWork' | 'readyToStart' | 'waiting';

export type QuadrantPrefs = {
  statusCategory?: ActivityStatusCategoryKey[];
  statusKeys?: string[];
};

export type StatusCatalogEntry = {
  key: string;
  category: ActivityStatusCategoryKey;
};

export const MY_WORK_QUADRANT_IDS: MyWorkQuadrantId[] = [
  'needsAttention',
  'activeWork',
  'readyToStart',
  'waiting',
];

export const DEFAULT_MY_WORK_QUADRANTS: Record<MyWorkQuadrantId, QuadrantPrefs> = {
  needsAttention: { statusKeys: ['BLOCKED', 'WAITING', 'ON_HOLD'] },
  activeWork: { statusCategory: ['IN_PROGRESS'], statusKeys: ['IN_PROGRESS', 'REOPENED'] },
  readyToStart: { statusCategory: ['TODO'], statusKeys: ['TODO', 'OPEN'] },
  waiting: { statusKeys: ['WAITING', 'IN_REVIEW'] },
};

export function mergeQuadrantsWithDefaults(
  incoming?: Partial<Record<MyWorkQuadrantId, QuadrantPrefs>>,
): Record<MyWorkQuadrantId, QuadrantPrefs> {
  return {
    ...DEFAULT_MY_WORK_QUADRANTS,
    ...(incoming && typeof incoming === 'object' ? incoming : {}),
  };
}

/** statusKeys ∪ catalogue keys whose category is in statusCategory; stable catalogue order. */
export function resolveEffectiveStatusKeys(
  prefs: QuadrantPrefs | undefined,
  catalog: StatusCatalogEntry[],
): string[] {
  const explicit = prefs?.statusKeys ?? [];
  const categories = prefs?.statusCategory ?? [];
  const fromCategory =
    categories.length > 0
      ? catalog.filter((s) => categories.includes(s.category)).map((s) => s.key)
      : [];

  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const key of catalog.map((s) => s.key)) {
    if ((explicit.includes(key) || fromCategory.includes(key)) && !seen.has(key)) {
      seen.add(key);
      ordered.push(key);
    }
  }
  for (const key of explicit) {
    if (!seen.has(key)) {
      seen.add(key);
      ordered.push(key);
    }
  }
  return ordered;
}

export function isWaitingQuadrant(quadrantId: MyWorkQuadrantId): boolean {
  return quadrantId === 'waiting';
}
