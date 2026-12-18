import { expansionForOpenPage } from '../wiki-tree';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const opened = expansionForOpenPage({
  savedExpanded: ['root'],
  savedCollapsed: ['parent', 'other'],
  rootIds: ['root'],
  pathIds: ['root', 'parent', 'leaf'],
});

assert(opened.expandedIds.includes('parent') && opened.expandedIds.includes('leaf'), 'path stays open');
assert(!opened.collapsedIds.includes('parent'), 'open ancestor leaves the collapsed set');
assert(opened.collapsedIds.includes('other'), 'unrelated collapse stays');
assert(opened.collapsedChanged, 'collapsed set changed');

const steady = expansionForOpenPage({
  savedExpanded: ['root', 'parent', 'leaf'],
  savedCollapsed: ['other'],
  rootIds: ['root'],
  pathIds: ['root', 'parent', 'leaf'],
});
assert(!steady.collapsedChanged, 'already open path does not rewrite collapse');
assert(!steady.expandedIds.includes('other'), 'collapsed branch stays closed');

console.log('wiki-tree-expansion ok');
