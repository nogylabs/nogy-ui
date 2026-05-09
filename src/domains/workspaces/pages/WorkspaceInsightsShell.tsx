import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { LineChart } from 'lucide-react';
import ComingSoonSurface from '../../../shared/components/ComingSoonSurface';

export default function WorkspaceInsightsShell() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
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
    <ComingSoonSurface
      icon={LineChart}
      title="Insights"
      description={`Workspace-level insights for ${workspaceName || 'this workspace'} are coming soon — trends, burndowns, and analytics will land here.`}
    />
  );
}
