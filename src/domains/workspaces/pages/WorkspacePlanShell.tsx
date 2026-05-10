import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarRange } from 'lucide-react';
import ComingSoonSurface from '../../../shared/components/ComingSoonSurface';

export default function WorkspacePlanShell() {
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
      icon={CalendarRange}
      title="Plan"
      description={`Roadmap and planning for ${workspaceName || 'this workspace'} will appear here (tracked under NG-071 / NGF-017).`}
    />
  );
}
