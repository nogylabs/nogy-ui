/** Query token for “assigned to the signed-in user” (Search / Activities). */
export const CURRENT_USER_ASSIGNEE_TOKEN = 'currentUser';

const MOBILE_ACTIVITY_QUERY_KEY = 'nogira.mobileActivityListQuery';

export function isMobileOwnWorkAssignee(assigneeIds: string | null | undefined): boolean {
  const parts = (assigneeIds || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length === 1 && parts[0] === CURRENT_USER_ASSIGNEE_TOKEN;
}

/** Pin mobile activity lists to the signed-in user’s assignments (NGB-089 / NG-734-P23). */
export function applyMobileOwnWorkAssignee(params: URLSearchParams): URLSearchParams {
  params.set('assigneeIds', CURRENT_USER_ASSIGNEE_TOKEN);
  return params;
}

/** Global Search or workspace Activities list (not a single activity detail). */
export function isMobileActivityListPath(pathname: string): boolean {
  if (pathname === '/home/search') return true;
  return /^\/workspaces\/[^/]+\/activities\/?$/.test(pathname);
}

/** Remember last mobile activity-list query so category rebuild after Wiki/Whiteboards keeps filters (NGB-090). */
export function rememberMobileActivityListQuery(search: string): void {
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    applyMobileOwnWorkAssignee(params);
    sessionStorage.setItem(MOBILE_ACTIVITY_QUERY_KEY, params.toString());
  } catch {
    /* ignore */
  }
}

export function readRememberedMobileActivityListQuery(): URLSearchParams {
  try {
    const raw = sessionStorage.getItem(MOBILE_ACTIVITY_QUERY_KEY) || '';
    return applyMobileOwnWorkAssignee(new URLSearchParams(raw));
  } catch {
    return applyMobileOwnWorkAssignee(new URLSearchParams());
  }
}
