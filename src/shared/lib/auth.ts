import { clearWikiNavigationQueryCache } from './wiki-nav-cache';

/** Fired after `refreshCurrentUserFromServer` updates `sessionStorage.currentUser`. */
export const IDENTITY_USER_UPDATED_EVENT = 'nogira-identity-user-updated';

export async function refreshCurrentUserFromServer(): Promise<Record<string, unknown> | null> {
  const token = localStorage.getItem('token');
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  if (!token) return null;
  try {
    const res = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
    });
    if (!res.ok) return null;
    const user = await res.json();
    sessionStorage.setItem('currentUser', JSON.stringify(user));
    window.dispatchEvent(new Event(IDENTITY_USER_UPDATED_EVENT));
    return user;
  } catch {
    return null;
  }
}

/** Session validation endpoint — 403 here is treated like expired session (NG-724-P5-C). */
export function isSessionMeEndpoint(url: string): boolean {
  try {
    const path = url.startsWith('http') ? new URL(url).pathname : url;
    return path === '/api/auth/me' || path.startsWith('/api/auth/me/');
  } catch {
    return url.includes('/api/auth/me');
  }
}

function redirectToLogin(): void {
  localStorage.removeItem('token');
  sessionStorage.removeItem('currentUser');
  if (!window.location.pathname.startsWith('/login')) {
    window.location.href = '/login';
  }
}

// Auto-logout when token expires
export function setupAuthInterceptor() {
  // Intercept all fetch requests globally to attach Authorization and handle 401/403
  const originalFetch = window.fetch;

  window.fetch = async function(input: RequestInfo | URL, init?: RequestInit) {
    // Clone init and inject Authorization header if token exists
    const token = localStorage.getItem('token');
    let nextInit: RequestInit = init ? { ...init } : {};
    nextInit.headers = new Headers(init?.headers || {});
    if (token && !(nextInit.headers as Headers).has('Authorization')) {
      (nextInit.headers as Headers).set('Authorization', `Bearer ${token}`);
    }

    // Rewrite absolute localhost API/UI calls to runtime base (env-driven)
    try {
      const apiBase = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const uiOrigin = window.location.origin;
      const toUrlString = (req: RequestInfo | URL) => (typeof req === 'string' ? req : req.toString());
      const originalUrl = toUrlString(input);

      // Only process absolute URLs; leave relative paths intact
      if (/^https?:\/\//i.test(originalUrl)) {
        const parsed = new URL(originalUrl);
        if (parsed.hostname === 'localhost') {
          // Decide target origin based on path namespace
          const isApi = parsed.pathname.startsWith('/api/');
          const targetOrigin = isApi && apiBase ? apiBase : uiOrigin;
          const rebuilt = targetOrigin.replace(/\/$/, '') + parsed.pathname + parsed.search + parsed.hash;
          input = rebuilt;
        }
      }
    } catch (_) {
      // noop: if parsing fails, proceed with original request
    }

    const response = await originalFetch(input, nextInit);

    // If unauthorized, logout; if forbidden on /api/auth/me, treat as session expiry.
    // NG-766-P1: only treat 401 as session expiry when this request actually sent a Bearer
    // token. Anonymous 401s (e.g. preferences/appearance on /login) are expected and must
    // not clear a token that login just wrote (in-flight race).
    const url = typeof input === 'string' ? input : input.toString();
    if (response.status === 401) {
      if (
        token &&
        !url.includes('/api/auth/login') &&
        !url.includes('/api/auth/register') &&
        !url.includes('/api/auth/activate')
      ) {
        console.log('Token expired or invalid, logging out...');
        redirectToLogin();
      }
    } else if (response.status === 403) {
      // Session /me denial → logout. Do NOT hard-navigate on every API 403
      // (NG-766-P1): optional calls like catalogue directory `/api/system/users`
      // return 403 for non-admins and must not eject the whole SPA.
      if (isSessionMeEndpoint(url)) {
        console.log('Session validation denied, logging out...');
        redirectToLogin();
      }
    }

    return response;
  };
}

// Check if user is authenticated
export function isAuthenticated(): boolean {
  return !!localStorage.getItem('token');
}

// Get current user from session
export function getCurrentUser(): any {
  const userStr = sessionStorage.getItem('currentUser');
  return userStr ? JSON.parse(userStr) : null;
}

// Logout user
export function logout() {
  localStorage.removeItem('token');
  sessionStorage.removeItem('currentUser');
  // Drop private wiki nav cache before another identity can render it (NG-734-P17).
  clearWikiNavigationQueryCache();
  window.location.href = '/login';
}

// Get token from localStorage
export function getToken(): string | null {
  return localStorage.getItem('token');
}

