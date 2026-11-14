import { moveBlockIndex, normalizeDocumentDropIndex, reorderBlocksById } from '../wiki-block-dnd';
import type { WikiBlock } from '../../blocks/types';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

const blocks = [
  { id: 'a', position: 0, type: 'text', markdown: 'A' },
  { id: 'b', position: 1, type: 'text', markdown: 'B' },
  { id: 'c', position: 2, type: 'text', markdown: 'C' },
] as WikiBlock[];

assert(normalizeDocumentDropIndex(0, 2) === 1, 'normalize after remove');
assert(normalizeDocumentDropIndex(2, 0) === 0, 'normalize before');

const reordered = reorderBlocksById(blocks, 'c', 0);
assert(reordered?.[0].id === 'c' && reordered?.[1].id === 'a', 'reorder to start');

const up = moveBlockIndex(blocks, 'b', -1);
assert(up?.[0].id === 'b', 'move up');
const down = moveBlockIndex(blocks, 'b', 1);
assert(down?.[2].id === 'b', 'move down');
const edge = moveBlockIndex(blocks, 'a', -1);
assert(edge?.[0].id === 'a', 'edge no-op');

console.log('wiki-block-dnd: ok');
