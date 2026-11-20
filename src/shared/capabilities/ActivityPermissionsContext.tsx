import { createContext, useContext, type ReactNode } from 'react';
import type { ActivityPermissions } from './activity-permissions';
import { READ_ONLY } from './activity-permissions';

const ActivityPermissionsContext = createContext<ActivityPermissions>(READ_ONLY);

export function ActivityPermissionsProvider({
  value,
  children,
}: {
  value: ActivityPermissions;
  children: ReactNode;
}) {
  return <ActivityPermissionsContext.Provider value={value}>{children}</ActivityPermissionsContext.Provider>;
}

export function useActivityPermissions(): ActivityPermissions {
  return useContext(ActivityPermissionsContext);
}