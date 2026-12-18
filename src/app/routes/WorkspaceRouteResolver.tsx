import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { NgLoading } from '../../shared/loading';
import {
  WorkspaceRouteProvider,
  type ResolvedWorkspaceRoute,
} from '../../shared/routing/workspace-route';

type GateState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; value: ResolvedWorkspaceRoute }
  | { status: 'unavailable' };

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

function replacementEnabled(): boolean {
  const flag = (window as { _env_?: { REACT_APP_READABLE_ADDRESS?: string } })._env_
    ?.REACT_APP_READABLE_ADDRESS;
  return flag !== 'false' && flag !== '0';
}

export default function WorkspaceRouteResolver() {
  const location = useLocation();
  const navigate = useNavigate();
  const kind = routeKind(location.pathname);
  const workspaceToken = location.pathname.split('/').filter(Boolean)[1] || '';
  const [state, setState] = useState<GateState>({ status: kind ? 'loading' : 'idle' });

  useEffect(() => {
    if (!kind || !workspaceToken) {
      setState({ status: 'idle' });
      return;
    }
    let cancelled = false;
    setState((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }));
    const base = (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || '';
    const query = new URLSearchParams({
      workspace: workspaceToken,
      kind,
      path: location.pathname,
    });
    const resource = resourceToken(location.pathname, kind);
    if (resource) query.set('resource', resource);

    fetch(`${base}/api/route-resolution?${query.toString()}`)
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (response.status === 403 && body?.workspaceId) {
          setState({
            status: 'ready',
            value: {
              workspaceId: body.workspaceId,
              resourceId: body.resourceId ?? null,
              kind,
            },
          });
          return;
        }
        if (!response.ok || body?.access !== 'allowed' || !body.workspaceId) {
          setState({ status: 'unavailable' });
          return;
        }
        setState({
          status: 'ready',
          value: {
            workspaceId: body.workspaceId,
            resourceId: body.resourceId ?? null,
            kind,
          },
        });
        if (!replacementEnabled() || !body.canonicalPath) return;
        const next = `${body.canonicalPath}${location.search}${location.hash}`;
        const current = `${location.pathname}${location.search}${location.hash}`;
        if (next !== current) navigate(next, { replace: true });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'unavailable' });
      });

    return () => {
      cancelled = true;
    };
  }, [kind, workspaceToken, location.pathname, location.search, location.hash, navigate]);

  if (!kind) return <Outlet />;
  if (state.status === 'loading' || state.status === 'idle') {
    return <NgLoading variant="page" label="Loading…" size="lg" />;
  }
  if (state.status === 'unavailable') {
    return (
      <div style={{ padding: 32 }}>
        <h1>Unavailable</h1>
        <p>This page is not available.</p>
      </div>
    );
  }
  if (state.status !== 'ready') return null;
  return (
    <WorkspaceRouteProvider value={state.value}>
      <Outlet />
    </WorkspaceRouteProvider>
  );
}
