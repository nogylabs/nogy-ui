import type { WikiBlock } from '../blocks/types';

export type BlockDropTarget =
  | { kind: 'document'; index: number }
  | { kind: 'column'; layoutBlockId: string; columnId: string; index: number };

/** Normalize a document drop index after removing `fromIndex`. */
export function normalizeDocumentDropIndex(fromIndex: number, toIndex: number): number {
  if (toIndex < 0) return 0;
  if (fromIndex < toIndex) return toIndex - 1;
  return toIndex;
}

export function reorderBlocksById(
  blocks: WikiBlock[],
  blockId: string,
  toIndex: number
): WikiBlock[] | null {
  const fromIndex = blocks.findIndex((b) => b.id === blockId);
  if (fromIndex < 0) return null;
  const clamped = Math.max(0, Math.min(toIndex, blocks.length - 1));
  if (fromIndex === clamped) return blocks;
  const next = [...blocks];
  const [item] = next.splice(fromIndex, 1);
  next.splice(clamped, 0, item);
  return next.map((block, position) => ({ ...block, position }));
}

export function moveBlockIndex(blocks: WikiBlock[], blockId: string, delta: -1 | 1): WikiBlock[] | null {
  const fromIndex = blocks.findIndex((b) => b.id === blockId);
  if (fromIndex < 0) return null;
  const toIndex = fromIndex + delta;
  if (toIndex < 0 || toIndex >= blocks.length) return blocks;
  return reorderBlocksById(blocks, blockId, toIndex);
}

export function describeDropTarget(target: BlockDropTarget): string {
  if (target.kind === 'document') {
    return `Moved to document position ${target.index + 1}`;
  }
  return `Moved into column ${target.columnId}`;
}
