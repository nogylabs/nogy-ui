import { Outlet, useMatch } from 'react-router-dom';
import { NgLoading } from '../../shared/loading';
import { useResolvedWorkspaceRoute } from '../../shared/routing/workspace-route';

export default function WorkspaceContentGate() {
  const route = useResolvedWorkspaceRoute();
  const legacyWiki = useMatch('/workspaces/:workspaceId/wiki/pages/:pageId');
  // Wiki owns its content skeleton so the tree stays mounted between pages.
  if (route?.contentReady === false && (route.kind !== 'wiki' || legacyWiki)) {
    return <NgLoading variant="page" label="Loading…" size="lg" />;
  }
  const item = route && route.kind !== 'workspace' && route.kind !== 'wiki';
  return <Outlet key={item ? `${route.kind}:${route.resourceId}` : 'content'} />;
}
