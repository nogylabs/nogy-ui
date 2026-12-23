/** Fail-closed flags for Settings → Users (server is source of truth). */

export type AdminUserRole = 'USER' | 'ADMIN' | 'SYSTEM_ADMIN' | 'CUSTOMER';

export type AdminUserAllowedActions = {
  edit: boolean;
  editFullName: boolean;
  editEmail: boolean;
  editRole: boolean;
  assignableRoles: AdminUserRole[];
  editEmailVerified: boolean;
  setPassword: boolean;
  sendPasswordReset: boolean;
  changeOrigin: boolean;
  archive: boolean;
  restore: boolean;
  anonymize: boolean;
  lockedReason: string | null;
};

export type AdminUsersViewer = {
  globalRole: string;
  canCreateUsers: boolean;
  manualInvitations: boolean;
  /** Roles the viewer may create or assign (server-side policy). */
  creatableRoles: AdminUserRole[];
};

export const NO_ACTIONS: AdminUserAllowedActions = {
  edit: false,
  editFullName: false,
  editEmail: false,
  editRole: false,
  assignableRoles: [],
  editEmailVerified: false,
  setPassword: false,
  sendPasswordReset: false,
  changeOrigin: false,
  archive: false,
  restore: false,
  anonymize: false,
  lockedReason: null,
};

export const DEFAULT_VIEWER: AdminUsersViewer = {
  globalRole: 'USER',
  canCreateUsers: false,
  manualInvitations: false,
  creatableRoles: [],
};

export function actionsFor(user: { allowedActions?: AdminUserAllowedActions | null }): AdminUserAllowedActions {
  return user.allowedActions ?? NO_ACTIONS;
}

export function isSelectable(
  user: { allowedActions?: AdminUserAllowedActions | null },
  policy: { allowUserArchiving: boolean; allowUserAnonymization: boolean },
): boolean {
  const a = actionsFor(user);
  return (policy.allowUserArchiving && a.archive) || (policy.allowUserAnonymization && a.anonymize);
}

/** Parse GET /api/system/users — supports new `{ users, viewer }` and legacy array. */
export function parseSystemUsersResponse(data: unknown): {
  users: Array<Record<string, unknown> & { allowedActions?: AdminUserAllowedActions }>;
  viewer: AdminUsersViewer;
} {
  if (Array.isArray(data)) {
    return { users: data, viewer: DEFAULT_VIEWER };
  }
  if (data && typeof data === 'object') {
    const obj = data as { users?: unknown; viewer?: Partial<AdminUsersViewer> };
    const users = Array.isArray(obj.users) ? obj.users : [];
    return {
      users,
      viewer: {
        globalRole: obj.viewer?.globalRole ?? DEFAULT_VIEWER.globalRole,
        canCreateUsers: Boolean(obj.viewer?.canCreateUsers),
        manualInvitations: obj.viewer?.globalRole === 'SYSTEM_ADMIN' && obj.viewer.manualInvitations === true,
        creatableRoles: Array.isArray(obj.viewer?.creatableRoles)
          ? (obj.viewer!.creatableRoles as unknown[]).filter(
              (r): r is AdminUserRole => r === 'CUSTOMER' || r === 'USER' || r === 'ADMIN' || r === 'SYSTEM_ADMIN',
            )
          : [],
      },
    };
  }
  return { users: [], viewer: DEFAULT_VIEWER };
}
