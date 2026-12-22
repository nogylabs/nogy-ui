import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import WorkspacePlanView from '../plan/components/WorkspacePlanView';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

export default function WorkspacePlanShell() {
  const { workspaceId } = useWorkspaceRouteIds();
  const [workspaceName, setWorkspaceName] = useState('');
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;

  useEffect(() => {
    if (!workspaceId) return;
    const token = localStorage.getItem('token');
    fetch(`${base}/api/workspaces/${workspaceId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => setWorkspaceName(data.name || ''))
      .catch(() => setWorkspaceName(''));
  }, [workspaceId]);

  return (
    <div
      style={{
        height: 'calc(100vh - 56px)',
        minHeight: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
      }}
    >
      <WorkspacePlanView workspaceId={workspaceId} workspaceName={workspaceName} />
    </div>
  );
}
