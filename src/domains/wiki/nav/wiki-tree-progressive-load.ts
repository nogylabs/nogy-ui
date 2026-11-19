const ROOT_KEY = 'root';

export type ProgressiveLoadPlan = {
  /** Parent keys to fetch in order (root first, then path, then selected, then other expanded). */
  orderedParentIds: string[];
  pathParentIds: string[];
  deferredExpandedIds: string[];
};

/**
 * Cold-path planner (NG-773-P3 / Q773.5=B).
 * Prioritizes root → ancestor path parents → selected page children → remaining expanded prefs.
 */
export function planColdLoad(options: {
  selectedPageId?: string;
  ancestorIds: string[];
  expandedIds: string[];
}): ProgressiveLoadPlan {
  const pathParentIds: string[] = [ROOT_KEY];
  for (const id of options.ancestorIds) {
    if (!pathParentIds.includes(id)) pathParentIds.push(id);
  }

  const orderedParentIds: string[] = [...pathParentIds];
  if (options.selectedPageId && !orderedParentIds.includes(options.selectedPageId)) {
    orderedParentIds.push(options.selectedPageId);
  }

  const deferredExpandedIds: string[] = [];
  for (const id of options.expandedIds) {
    if (orderedParentIds.includes(id) || id === ROOT_KEY) continue;
    deferredExpandedIds.push(id);
    orderedParentIds.push(id);
  }

  return { orderedParentIds, pathParentIds, deferredExpandedIds };
}

/**
 * Warm reconcile parents: root + expanded (with children) + ancestors of selection.
 */
export function planParentsToRefresh(options: {
  expandedIds: string[];
  ancestorPathIds: string[];
  selectedPageId?: string;
}): string[] {
  const out: string[] = [ROOT_KEY];
  for (const id of options.ancestorPathIds) {
    if (id && !out.includes(id)) out.push(id);
  }
  if (options.selectedPageId && !out.includes(options.selectedPageId)) {
    out.push(options.selectedPageId);
  }
  for (const id of options.expandedIds) {
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}
