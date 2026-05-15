/** Phase A only — replace with `GET /api/auth/me/workspaces` in Phase B. */
export type AccountWorkspaceFixtureRow = {
  key: string;
  name: string;
  ownerLabel: string;
  roleLabel: string;
  joinedAtLabel: string;
};

const ROLES = ['Owner', 'Administrator', 'Member', 'Manager'] as const;
const OWNERS = ['Demo Owner', 'Jane Doe', 'Acme Ops'];

/** 24 rows — exercises client pagination (20 per page). */
export const ACCOUNT_WORKSPACE_MEMBERSHIPS_FIXTURE: AccountWorkspaceFixtureRow[] = Array.from({ length: 24 }, (_, i) => {
  const n = i + 1;
  return {
    key: `WS-${String(n).padStart(3, '0')}`,
    name: `Sample workspace ${n}`,
    ownerLabel: OWNERS[i % OWNERS.length],
    roleLabel: ROLES[i % ROLES.length],
    joinedAtLabel: `${['Jan', 'Feb', 'Mar', 'Apr', 'May'][i % 5]} ${10 + (i % 18)}, 2024`,
  };
});
