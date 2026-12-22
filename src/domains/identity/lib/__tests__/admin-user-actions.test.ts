import {
  NO_ACTIONS,
  actionsFor,
  isSelectable,
  parseSystemUsersResponse,
} from '../admin-user-actions';

function expect(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

expect(JSON.stringify(actionsFor({})) === JSON.stringify(NO_ACTIONS), 'missing allowedActions → fail closed');

expect(
  isSelectable(
    { allowedActions: { ...NO_ACTIONS, archive: false, anonymize: false } },
    { allowUserArchiving: true, allowUserAnonymization: true },
  ) === false,
  'isSelectable false when locked',
);

expect(
  isSelectable(
    { allowedActions: { ...NO_ACTIONS, archive: true } },
    { allowUserArchiving: true, allowUserAnonymization: true },
  ) === true,
  'isSelectable true when archive allowed',
);

const parsed = parseSystemUsersResponse({
  users: [{ id: '1' }],
  viewer: { globalRole: 'ADMIN', canCreateUsers: true, creatableRoles: ['USER', 'ADMIN', 'BOGUS'] },
});
expect(parsed.users.length === 1, 'parse users');
expect(parsed.viewer.canCreateUsers === true, 'parse viewer');
expect(
  parsed.viewer.creatableRoles.join(',') === 'USER,ADMIN',
  'creatableRoles parsed and unknown roles dropped',
);

const legacy = parseSystemUsersResponse([{ id: '1' }]);
expect(legacy.users.length === 1, 'legacy array');
expect(legacy.viewer.canCreateUsers === false, 'legacy viewer fail-closed');
expect(legacy.viewer.creatableRoles.length === 0, 'legacy creatableRoles fail-closed');

expect(!legacy.viewer.manualInvitations, 'legacy payload cannot offer invitation links');
for (const globalRole of ['ADMIN', 'USER', 'SYSTEM_ADMIN']) {
  const { viewer } = parseSystemUsersResponse({ users: [], viewer: { globalRole, manualInvitations: true } });
  expect(viewer.manualInvitations === (globalRole === 'SYSTEM_ADMIN'), 'only system admins create manual invitations');
}
