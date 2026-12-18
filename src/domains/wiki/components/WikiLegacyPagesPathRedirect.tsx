import { Navigate, useLocation, useParams } from 'react-router-dom';
import { wikiPagePath } from '../utils/wiki-page-path';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

/**
 * NG-749-P0 / NGB-099 — compatibility redirect.
 * `/workspaces/:workspaceId/wiki/pages/:pageId` → canonical `/wiki/:pageId`
 * Preserves query string and hash; stays inside PrivateRoute (auth unchanged).
 */
export default function WikiLegacyPagesPathRedirect() {
  const { workspaceId, pageId } = useWorkspaceRouteIds();
  const location = useLocation();

  if (!workspaceId || !pageId) {
    return <Navigate to="/home/wiki" replace />;
  }

  const to = `${wikiPagePath(workspaceId, pageId)}${location.search}${location.hash}`;
  return <Navigate to={to} replace />;
}
