/** NG-099 Phase 2b — literal token in filter CSV / URL; resolved server-side and in board client filters. */
export const VIEWER_USER_FILTER_TOKEN = 'currentUser';

export function resolveViewerTokensInIdList(ids: string[], meId: string | null): string[] {
  return ids
    .map((id) => (id === VIEWER_USER_FILTER_TOKEN ? meId : id))
    .filter((id): id is string => Boolean(id));
}
