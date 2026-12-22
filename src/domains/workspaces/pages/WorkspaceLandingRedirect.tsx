import { readablePath } from '../../../shared/routing/readable-path';
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';
import { workspaceLandingPath } from '../lib/workspaceLandingPath';

type Board = { id: string; type: string };

export default function WorkspaceLandingRedirect() {
  const { workspaceId, workspacePath } = useWorkspaceRouteIds();
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    setTarget(null);
    const token = localStorage.getItem('token');
    const headers: HeadersInit = token ? { Authorization: 'Bearer ' + token } : {};
    const base = getRuntimeApiBase();
    Promise.all([
      fetch(`${base}/api/workspaces/${workspaceId}`, { headers, credentials: 'include' }).then((r) => r.json()),
      fetch(`${base}/api/boards?workspaceId=${workspaceId}`, { headers, credentials: 'include' }).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([workspace, boards]) => {
        if (cancelled) return;
        const type = workspace?.type || workspace?.workspace?.type;
        if (type === 'SERVICE_DESK') {
          const queue = (Array.isArray(boards) ? boards : []).find((board: Board) => board.type === 'QUEUE');
          setTarget(queue ? readablePath(queue.canonicalPath, `/workspaces/${workspaceId}/boards/${queue.id}`) : `${workspacePath}/activities`);
          return;
        }
        setTarget(workspaceLandingPath(workspaceId, type, workspace?.canonicalPath));
      })
      .catch(() => { if (!cancelled) setTarget(`${workspacePath}/activities`); });
    return () => { cancelled = true; };
  }, [workspaceId, workspacePath]);

  if (!workspaceId) return <Navigate to="/home" replace />;
  if (!target) return <p role="status">Opening workspace…</p>;
  return <Navigate to={target} replace />;
}
