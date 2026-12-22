import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import WorkspacesDiscoveryView from '../components/WorkspacesDiscoveryView';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

/** NG-606 Ph9 / NG-775-P5.a — child workspaces under a Portfolio (+ create/link). */
export default function ChildWorkspaces() {
  const { workspaceId } = useWorkspaceRouteIds();
  const [portfolioName, setPortfolioName] = useState<string | undefined>();

  useEffect(() => {
    if (!workspaceId) return;
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    fetch(`${base}/api/workspaces/${workspaceId}`, { credentials: 'include', headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const name = data?.workspace?.name || data?.name;
        if (typeof name === 'string') setPortfolioName(name);
      })
      .catch(() => undefined);
  }, [workspaceId]);

  return (
    <WorkspacesDiscoveryView
      portfolioParentId={workspaceId}
      portfolioName={portfolioName}
      title="Child Workspaces"
      description="Workspaces linked to this portfolio. You only see ones you can access — as a member, owner, or through open visibility. Private child workspaces stay hidden until you are added. Owners and managers can create a new child or link an orphan workspace."
      searchPlaceholder="Search child workspaces..."
      emptyTitle="No child workspaces found"
      emptyHint="Create a child workspace or link an existing orphan workspace to this portfolio."
      showTypeTabs={false}
      showCreateButton={false}
      showPortfolioChildActions
    />
  );
}
