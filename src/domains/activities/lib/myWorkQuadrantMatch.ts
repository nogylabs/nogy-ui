import {
  type MyWorkQuadrantId,
  type QuadrantPrefs,
  type StatusCatalogEntry,
  resolveEffectiveStatusKeys,
  isWaitingQuadrant,
} from './myWorkQuadrants';

export type MyWorkMatchItem = {
  statusKey: string;
  assignee?: { id: string } | null;
  reporter?: { id: string } | null;
  reporterId?: string | null;
  updatedAtIso: string;
};

function reporterIdOf(item: MyWorkMatchItem): string | null {
  return item.reporter?.id ?? item.reporterId ?? null;
}

export function matchQuadrantItem(
  quadrantId: MyWorkQuadrantId,
  item: MyWorkMatchItem,
  quadrants: Record<MyWorkQuadrantId, QuadrantPrefs>,
  catalog: StatusCatalogEntry[],
  viewerUserId: string,
): boolean {
  const effectiveKeys = resolveEffectiveStatusKeys(quadrants[quadrantId], catalog);
  if (effectiveKeys.length === 0 || !effectiveKeys.includes(item.statusKey)) {
    return false;
  }

  if (isWaitingQuadrant(quadrantId)) {
    return reporterIdOf(item) === viewerUserId;
  }

  return item.assignee?.id === viewerUserId;
}

export function sortMyWorkItemsByUpdatedDesc<T extends { updatedAtIso: string }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => new Date(b.updatedAtIso).getTime() - new Date(a.updatedAtIso).getTime(),
  );
}

export function filterQuadrantItems<T extends MyWorkMatchItem>(
  quadrantId: MyWorkQuadrantId,
  items: T[],
  quadrants: Record<MyWorkQuadrantId, QuadrantPrefs>,
  catalog: StatusCatalogEntry[],
  viewerUserId: string,
  maxRows?: number,
): T[] {
  const matched = sortMyWorkItemsByUpdatedDesc(
    items.filter((item) => matchQuadrantItem(quadrantId, item, quadrants, catalog, viewerUserId)),
  );
  if (maxRows != null && maxRows >= 0) {
    return matched.slice(0, maxRows);
  }
  return matched;
}
