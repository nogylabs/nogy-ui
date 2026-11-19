import { DEFAULT_WIKI_DRAFT_TIMINGS } from '../wiki-draft-timing';
import { buildWikiDraftIdbKey, newWikiEditSessionId } from '../wiki-draft-identities';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(
  buildWikiDraftIdbKey({
    workspaceId: 'ws',
    pageId: 'p',
    userId: 'u',
    sessionId: 's',
  }) === 'ws/p/u/s',
  'idb key'
);

const a = newWikiEditSessionId();
const b = newWikiEditSessionId();
assert(a !== b && a.length > 8, 'session ids');

assert(DEFAULT_WIKI_DRAFT_TIMINGS.localIdleMs === 500, 'local idle');
assert(DEFAULT_WIKI_DRAFT_TIMINGS.serverIdleMs === 30_000, 'server idle');
assert(DEFAULT_WIKI_DRAFT_TIMINGS.maxUnsavedMs === 60_000, 'max unsaved');

console.log('wiki-autosave-coordinator identities: ok');
