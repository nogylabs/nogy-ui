import { migrateLegacyBrowserStorage } from './legacy-storage-migrate';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

function clear(): void {
  localStorage.clear();
  sessionStorage.clear();
}

clear();
localStorage.setItem('nogira.selectedWorkspaceId', 'ws-1');
migrateLegacyBrowserStorage();
assert(localStorage.getItem('nogy.selectedWorkspaceId') === 'ws-1', 'copies legacy');
assert(localStorage.getItem('nogira.selectedWorkspaceId') === null, 'removes legacy');

clear();
localStorage.setItem('nogy.selectedWorkspaceId', 'new');
localStorage.setItem('nogira.selectedWorkspaceId', 'old');
migrateLegacyBrowserStorage();
assert(localStorage.getItem('nogy.selectedWorkspaceId') === 'new', 'keeps existing');
assert(localStorage.getItem('nogira.selectedWorkspaceId') === null, 'drops legacy when new present');

clear();
sessionStorage.setItem('nogira_active_challenge_id', 'ch-1');
migrateLegacyBrowserStorage();
assert(sessionStorage.getItem('nogy_active_challenge_id') === 'ch-1', 'session migrate');

console.log('legacy-storage-migrate.test.ts: ok');
