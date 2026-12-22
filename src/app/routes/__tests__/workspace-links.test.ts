import { buildWorkspaceMenu, getActiveWorkspaceMenuItem } from '../../../shared/components/Layout/workspaceMenu';
import { activityHref, readablePath } from '../../../shared/routing/readable-path';
import { workspaceLandingPath } from '../../../domains/workspaces/lib/workspaceLandingPath';
import { wikiPagePath } from '../../../domains/wiki/utils/wiki-page-path';
import { workspaceBoardNavPath } from '../../../domains/boards/scrum/lib/scrum-board-url';

function equal(actual: unknown, expected: string) {
  if (actual !== expected) throw new Error(`Expected ${expected}, got ${String(actual)}`);
}

const base = '/workspaces/DESK';
const canonicalPath = base + '/boards/renamed-0123456789ab';
const board = { id: 'b', name: 'Old name', type: 'QUEUE', canonicalPath };
const menu = buildWorkspaceMenu({
  workspaceId: 'ws', workspacePath: base, workspaceType: 'SERVICE_DESK',
  caps: undefined, boards: [board], scrumActiveSprintMap: new Map(),
});
const queue = menu.find((item) => item.id === 'board-b');
const wiki = menu.find((item) => item.id === 'wiki');
equal(queue?.kind === 'board' && queue.to, canonicalPath);
equal(wiki?.kind === 'link' && wiki.to, base + '/wiki');
equal(getActiveWorkspaceMenuItem(menu, base + '/wiki/notes-0123456789ab')?.id, 'wiki');
equal(workspaceBoardNavPath('ws', { ...board, type: 'SCRUM' }, true), canonicalPath + '?tab=active-sprint');
equal(workspaceBoardNavPath('ws', { ...board, type: 'KANBAN', defaultAssigneeFilterCurrentUser: true }),
  canonicalPath + '?assigneeIds=currentUser');
const opsMenu = buildWorkspaceMenu({
  workspaceId: 'ws', workspacePath: '/workspaces/OPS', workspaceType: 'OPS',
  caps: undefined, boards: [], scrumActiveSprintMap: new Map(),
});
equal(String(opsMenu.filter((item) => item.kind === 'link' && item.id === 'insights').length), '1');
equal(String(opsMenu.filter((item) => item.kind === 'link' && item.id === 'plan').length), '1');
equal(workspaceLandingPath('ws', 'DOCUMENTATION', base), base + '/wiki');
equal(workspaceLandingPath('ws', 'SERVICE_DESK', base), base);
equal(workspaceLandingPath('ws', 'PORTFOLIO', base), base + '/plan');
equal(activityHref('ws', 'a', base + '/activities/DESK-1'), base + '/activities/DESK-1');
equal(wikiPagePath('ws', 'page'), '/workspaces/ws/wiki/page');
equal(readablePath('https://other.invalid/workspaces/OTHER', 'fallback'), 'fallback');
equal(readablePath(base + '?x=1', 'fallback'), 'fallback');
equal(activityHref('ws', 'a'), '/workspaces/ws/activities/a');
equal(workspaceBoardNavPath('ws', { ...board, canonicalPath: undefined }), '/workspaces/ws/boards/b');

Object.defineProperty(globalThis, 'window', {
  configurable: true, value: { _env_: { REACT_APP_READABLE_ADDRESS: '0' } },
});
try {
  equal(workspaceLandingPath('ws', 'DOCUMENTATION', base), '/workspaces/ws/wiki');
  equal(workspaceBoardNavPath('ws', board), '/workspaces/ws/boards/b');
  equal(activityHref('ws', 'a', base + '/activities/DESK-1'), '/workspaces/ws/activities/a');
} finally {
  Reflect.deleteProperty(globalThis, 'window');
}
