import { planColdLoad, planParentsToRefresh } from '../wiki-tree-progressive-load';
import { applyRemoteBranch, remapSelectionAfterDelete } from '../wiki-tree-reconcile';
import { buildWikiTreeCacheKey } from '../wiki-tree-cache-types';
import { createWikiTreePrefetch } from '../wiki-tree-prefetch';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const cold = planColdLoad({
  selectedPageId: 'leaf',
  ancestorIds: ['a', 'b'],
  expandedIds: ['a', 'x', 'leaf', 'y'],
});
assert(cold.orderedParentIds[0] === 'root', 'cold starts at root');
assert(cold.pathParentIds.includes('a') && cold.pathParentIds.includes('b'), 'path parents');
assert(cold.orderedParentIds.indexOf('leaf') < cold.orderedParentIds.indexOf('x'), 'selected before deferred');
assert(cold.deferredExpandedIds.includes('x') && cold.deferredExpandedIds.includes('y'), 'deferred others');

const warm = planParentsToRefresh({
  expandedIds: ['p1'],
  ancestorPathIds: ['a'],
  selectedPageId: 'leaf',
});
assert(warm[0] === 'root', 'warm root first');
assert(warm.includes('a') && warm.includes('leaf') && warm.includes('p1'), 'warm parents');

const merged = applyRemoteBranch(
  [
    { id: '1', parentId: null, title: 'Old', slug: 'old', hasChildren: false, sortOrder: 0, versionNumber: 1, updatedAt: 'a' },
    { id: '2', parentId: null, title: 'Gone', slug: 'gone', hasChildren: false, sortOrder: 1, versionNumber: 1, updatedAt: 'a' },
  ],
  [
    { id: '1', parentId: null, title: 'New', slug: 'old', hasChildren: true, sortOrder: 0, versionNumber: 2, updatedAt: 'b' },
    { id: '3', parentId: null, title: 'Added', slug: 'added', hasChildren: false, sortOrder: 1, versionNumber: 1, updatedAt: 'b' },
  ]
);
assert(merged.removedIds.includes('2'), 'removed remote-missing');
assert(merged.items[0].title === 'New' && merged.items[0].hasChildren === true, 'updated fields');
assert(merged.changed, 'changed flag');

const remapped = remapSelectionAfterDelete('leaf', ['rootish', 'a', 'leaf'], new Set(['a']));
assert(remapped === 'a', 'remap to nearest ancestor');

const key = buildWikiTreeCacheKey({
  origin: 'http://localhost:3003',
  userId: 'u1',
  workspaceId: 'w1',
  wikiSpaceId: 'w1',
});
assert(key.includes('|u1|') && key.endsWith('|v1'), 'cache key shape');

const started: string[] = [];
const prefetch = createWikiTreePrefetch({ concurrency: 2 });
prefetch.setRunner(async (id) => {
  started.push(id);
  await new Promise((r) => setTimeout(r, 5));
});
prefetch.schedulePrefetch('a');
prefetch.schedulePrefetch('b');
prefetch.schedulePrefetch('c');
prefetch.cancelAll();
await new Promise((r) => setTimeout(r, 20));
assert(prefetch.pendingCount === 0, 'cancel clears pending');

console.log('wiki-tree-nav-helpers: ok');
