import WorkspacesDiscoveryView from '../components/WorkspacesDiscoveryView';

export default function Workspaces() {
  return (
    <WorkspacesDiscoveryView
      title="Workspaces"
      description="Lists and search only show workspaces you can discover: ones you belong to, own, and open workspaces (signed-in users). Private workspaces stay hidden until you are added as a member."
      showTypeTabs
      showCreateButton
    />
  );
}
