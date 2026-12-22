import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import WorkspaceInsightsView from '../insights/components/WorkspaceInsightsView';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

export default function WorkspaceInsightsShell() {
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

  if (!workspaceId) {
    return <div style={{ padding: 24 }}>Missing workspace.</div>;
  }

  return <WorkspaceInsightsView workspaceId={workspaceId} workspaceName={workspaceName} />;
}
