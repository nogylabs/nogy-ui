import { useParams } from 'react-router-dom';
import WorkspacesDiscoveryView from '../components/WorkspacesDiscoveryView';

/** NG-606 Ph9 — DEVELOPMENT workspaces under a Portfolio (same grid as /home/workspaces). */
export default function ChildWorkspaces() {
  const { workspaceId } = useParams<{ workspaceId: string }>();

  return (
    <WorkspacesDiscoveryView
      portfolioParentId={workspaceId}
      title="Child Workspaces"
      description="Development workspaces linked to this portfolio. You only see ones you can access — as a member, owner, or through open visibility. Private child workspaces stay hidden until you are added."
      searchPlaceholder="Search child workspaces..."
      emptyTitle="No child workspaces found"
      emptyHint="Try adjusting your search, or add a Development workspace under this portfolio in Settings."
      showTypeTabs={false}
      showCreateButton={false}
    />
  );
}
