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

/** Pin mobile activity lists to the signed-in user’s assignments (entry default — NGB-089 / NG-734-P23). */
export function applyMobileOwnWorkAssignee(params: URLSearchParams): URLSearchParams {
  params.set('assigneeIds', CURRENT_USER_ASSIGNEE_TOKEN);
  return params;
}

/** Global Search or workspace Activities list (not a single activity detail). */
export function isMobileActivityListPath(pathname: string): boolean {
  if (pathname === '/home/search') return true;
  return /^\/workspaces\/[^/]+\/activities\/?$/.test(pathname);
}

/**
 * Remember last mobile activity-list query so category rebuild after Wiki/Whiteboards
 * can restore non-assignee filters (NGB-090). Stores the actual query — does not force
 * assignee pin (NG-734-P26 / NGB-092); category entry applies the default pin itself.
 */
export function rememberMobileActivityListQuery(search: string): void {
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    sessionStorage.setItem(MOBILE_ACTIVITY_QUERY_KEY, params.toString());
  } catch {
    /* ignore */
  }
}

/** Last remembered activity-list query as-is (may omit assignee after user cleared Myself). */
export function readRememberedMobileActivityListQuery(): URLSearchParams {
  try {
    const raw = sessionStorage.getItem(MOBILE_ACTIVITY_QUERY_KEY) || '';
    return new URLSearchParams(raw);
  } catch {
    return new URLSearchParams();
  }
}
