import {
  type MyWorkQuadrantId,
  type QuadrantPrefs,
  type StatusCatalogEntry,
  resolveEffectiveStatusKeys,
  isWaitingQuadrant,
} from './myWorkQuadrants';

export function buildMyWorkSearchUrl(
  quadrantId: MyWorkQuadrantId,
  quadrants: Record<MyWorkQuadrantId, QuadrantPrefs>,
  catalog: StatusCatalogEntry[],
): string {
  const params = new URLSearchParams();
  if (isWaitingQuadrant(quadrantId)) {
    params.set('reporterIds', 'currentUser');
  } else {
    params.set('assigneeIds', 'currentUser');
  }

  const statusKeys = resolveEffectiveStatusKeys(quadrants[quadrantId], catalog);
  if (statusKeys.length > 0) {
    params.set('statusKeys', statusKeys.join(','));
  }

  return `/home/search?${params.toString()}`;
}

/** Header "View all" — all work assigned to me (Q602.5 → A). */
export function buildMyWorkHeaderSearchUrl(): string {
  return '/home/search?assigneeIds=currentUser';
}

export type MyWorkQuickFilterPreset = 'dueToday' | 'overdue' | 'blocked' | 'waitingOnMe';

/** Quick filter deeplinks (NG-602 Ph3). */
export function buildMyWorkQuickFilterSearchUrl(preset: MyWorkQuickFilterPreset): string {
  const params = new URLSearchParams();
  params.set('assigneeIds', 'currentUser');

  switch (preset) {
    case 'dueToday':
      params.set('duePreset', 'today');
      break;
    case 'overdue':
      params.set('duePreset', 'overdue');
      break;
    case 'blocked':
      params.set('statusCategories', 'BLOCKED');
      break;
    case 'waitingOnMe':
      params.set('statusCategories', 'WAITING');
      break;
  }

  return `/home/search?${params.toString()}`;
}
