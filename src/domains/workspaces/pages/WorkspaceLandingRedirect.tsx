import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';
import { workspaceLandingPath } from '../lib/workspaceLandingPath';

type Board = { id: string; type: string };

export default function WorkspaceLandingRedirect() {
  const { workspaceId } = useWorkspaceRouteIds();
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    setTarget(null);
    const token = localStorage.getItem('token');
    const headers: HeadersInit = token ? { Authorization: 'Bearer ' + token } : {};
    const base = getRuntimeApiBase();
    Promise.all([
      fetch(`${base}/api/workspaces/${workspaceId}`, { headers, credentials: 'include' }).then((r) => r.json()),
      fetch(`${base}/api/boards?workspaceId=${workspaceId}`, { headers, credentials: 'include' }).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([workspace, boards]) => {
        const type = workspace?.type || workspace?.workspace?.type;
        if (type === 'SERVICE_DESK') {
          const queue = (Array.isArray(boards) ? boards : []).find((board: Board) => board.type === 'QUEUE');
          setTarget(queue ? `/workspaces/${workspaceId}/boards/${queue.id}` : `/workspaces/${workspaceId}/activities`);
          return;
        }
        setTarget(workspaceLandingPath(workspaceId, type));
      })
      .catch(() => setTarget(`/workspaces/${workspaceId}/activities`));
  }, [workspaceId]);

  if (!workspaceId) return <Navigate to="/home" replace />;
  if (!target) return <p role="status">Opening workspace…</p>;
  return <Navigate to={target} replace />;
}
