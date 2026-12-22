import { Navigate, useParams } from 'react-router-dom';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

/** @deprecated Prefer WorkspaceSettings on both /settings and /settings/defaults routes. */
export default function WorkspaceDefaultsSettings() {
  const { workspaceId, workspacePath } = useWorkspaceRouteIds();
  if (!workspaceId) return null;
  return <Navigate to={`${workspacePath}/settings?tab=defaults`} replace />;
}
