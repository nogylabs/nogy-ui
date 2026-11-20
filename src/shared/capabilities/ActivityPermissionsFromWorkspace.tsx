import type { ReactNode } from 'react';
import { deriveActivityPermissions } from './activity-permissions';
import { ActivityPermissionsProvider } from './ActivityPermissionsContext';
import { useWorkspaceCapabilities } from './useWorkspaceCapabilities';

type Props = {
  workspaceId?: string | null;
  activityArchived?: boolean;
  children: ReactNode;
};

/**
 * Loads workspace capabilities (cached) and provides derived activity permissions to descendants.
 * Fail-closed while loading (Q461.P6.1 A).
 */
export default function ActivityPermissionsFromWorkspace({
  workspaceId,
  activityArchived = false,
  children,
}: Props) {
  const { caps, loading } = useWorkspaceCapabilities(workspaceId);
  const workspaceArchived = caps?.lifecycleStatus === 'ARCHIVED';
  const permissions = deriveActivityPermissions(loading ? undefined : caps, {
    activityArchived,
    workspaceArchived,
  });
  return <ActivityPermissionsProvider value={permissions}>{children}</ActivityPermissionsProvider>;
}