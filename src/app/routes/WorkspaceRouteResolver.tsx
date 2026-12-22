import { readableAddressesEnabled } from '../../shared/routing/readable-path';
import { startTransition, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { getToken, IDENTITY_USER_UPDATED_EVENT } from '../../shared/lib/auth';
import { getRuntimeApiBase } from '../../shared/lib/runtime-api-base';
import { NgLoading } from '../../shared/loading';
import {
  WorkspaceRouteProvider,
  type ResolvedWorkspaceRoute,
} from '../../shared/routing/workspace-route';

type Resolution = {
  session: string | null;
  pathname: string;
  canonical: string | null;
  workspaceKey: string | null;
  route: ResolvedWorkspaceRoute | null;
};

function subscribeToSession(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(IDENTITY_USER_UPDATED_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(IDENTITY_USER_UPDATED_EVENT, onChange);
  };
}

function routeKind(pathname: string): ResolvedWorkspaceRoute['kind'] | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] !== 'workspaces' || !parts[1]) return null;
  if (parts[2] === 'activities' && parts[3]) return 'activity';
  if (parts[2] === 'boards' && parts[3]) return 'board';
  if (parts[2] === 'wiki' && parts[3] === 'pages' && parts[4]) return 'wiki';
  if (parts[2] === 'wiki' && parts[3]) return 'wiki';
  if (parts[2] === 'whiteboards' && parts[3]) return 'whiteboard';
  return 'workspace';
}

function resourceToken(pathname: string, kind: ResolvedWorkspaceRoute['kind']): string {
  const parts = pathname.split('/').filter(Boolean);
  if (kind === 'activity' || kind === 'board' || kind === 'whiteboard') return parts[3] || '';
  if (kind === 'wiki') return parts[3] === 'pages' ? parts[4] || '' : parts[3] || '';
  return '';
}

export default function WorkspaceRouteResolver() {
  const session = useSyncExternalStore(subscribeToSession, getToken);
  const location = useLocation();
  const { pathname } = location;
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const latest = useRef({ location, navigate, navigationType });
  const replacement = useRef<Resolution | null>(null);
  const [result, setResult] = useState<Resolution | null>(null);
  const kind = routeKind(pathname);
  const workspaceToken = pathname.split('/').filter(Boolean)[1] || '';

  // A filter edit while resolving must survive the replacement without restarting the lookup.
  useLayoutEffect(() => {
    latest.current = { location, navigate, navigationType };
  }, [location, navigate, navigationType]);

  // Start network work in a passive effect so StrictMode can clean up its
  // first mount before the queued fetch starts.
  useEffect(() => {
    const expected = replacement.current;
    replacement.current = null;
    if (!kind || !workspaceToken) return;
    if (expected?.canonical === pathname && expected.session === session &&
        latest.current.navigationType === 'REPLACE') return;

    const controller = new AbortController();
    const { signal } = controller;
    const isCurrent = () => !signal.aborted && session === getToken() && latest.current.location.pathname === pathname;
    const query = new URLSearchParams({ workspace: workspaceToken, kind, path: pathname });
    const resource = resourceToken(pathname, kind);
    if (resource) query.set('resource', resource);

    async function resolve(targetKind: ResolvedWorkspaceRoute['kind']) {
      // StrictMode can discard the first mount before any request is sent.
      await Promise.resolve();
      if (!isCurrent()) return;
      const unavailable = { session, pathname, canonical: null, workspaceKey: null, route: null };
      try {
        const response = await fetch(`${getRuntimeApiBase()}/api/route-resolution?${query}`, { signal });
        const body = await response.json();
        if (!isCurrent()) return;
        const restricted = response.status === 403 && body?.access === 'restricted';
        if ((!restricted && (!response.ok || body?.access !== 'allowed')) ||
            !body?.workspaceId || (resource && !body.resourceId)) {
          setResult(unavailable);
          return;
        }
        const canonical = !restricted && readableAddressesEnabled() ? body.canonicalPath ?? null : null;
        const next: Resolution = {
          session, pathname, canonical,
          workspaceKey: restricted ? null : body.workspaceKey,
          route: {
            workspaceId: body.workspaceId,
            workspacePath: restricted ? undefined : body.workspacePath,
            resourceId: body.resourceId ?? null,
            kind: targetKind,
            restricted,
          },
        };
        if (!canonical || canonical === pathname) {
          setResult(next);
          return;
        }
        // Commit identity and URL together. An intermediate render could run the
        // Wiki content or a landing page redirect against the old URL.
        const { location: current, navigate: replace } = latest.current;
        replacement.current = next;
        startTransition(() => {
          setResult(next);
          replace(
            { pathname: canonical, search: current.search, hash: current.hash },
            { replace: true, state: current.state },
          );
        });
      } catch {
        if (isCurrent()) setResult(unavailable);
      }
    }
    void resolve(kind);
    return () => controller.abort();
  }, [pathname, kind, workspaceToken, session]);

  if (!kind) return <Outlet />;
  const current = result?.session === session ? result : null;
  const exact = current && (pathname === current.pathname || pathname === current.canonical);
  if (exact && !current.route) {
    return (
      <div style={{ padding: 32 }}>
        <h1>Unavailable</h1>
        <p>This page is not available.</p>
      </div>
    );
  }

  // Never carry a resource ID across paths. Only a verified workspace can keep its layout.
  const previous = current?.route;
  const sameWorkspace = previous && !previous.restricted &&
    (workspaceToken === previous.workspaceId || workspaceToken === current.workspaceKey);
  const route = exact ? current.route : sameWorkspace ? {
    workspaceId: previous.workspaceId,
    workspacePath: previous.workspacePath,
    resourceId: null,
    kind,
    contentReady: kind === 'workspace',
  } : null;
  if (!route) return <NgLoading variant="page" label="Loading…" size="lg" />;
  return (
    <WorkspaceRouteProvider key={route.workspaceId} value={route}>
      <Outlet />
    </WorkspaceRouteProvider>
  );
}
