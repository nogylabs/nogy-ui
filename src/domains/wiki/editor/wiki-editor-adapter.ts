/**
 * NG-772-P1 — typed Wiki editor adapter (document commands, not a second document).
 *
 * Pure snapshot transforms. React (`WikiBlockEditor`) owns Toast handoff and calls
 * these commands; UI must not keep a parallel block tree.
 *
 * Serialization does NOT sanitize HTML/scripts/links — that is a renderer / paste
 * concern (P0 unsafe-paste fixture). Accepted canonicalization: thematic breaks → `---`.
 */
import type { MacroBlock, TextBlock, WikiBlock } from '../blocks/types';
import { markdownToBlocks } from '../blocks/wiki-block-parse';
import { blocksToMarkdown } from '../blocks/wiki-block-serialize';
import { normalizeWikiMarkdown } from '../utils/normalize-wiki-markdown';
import { cloneWikiBlocksViaMarkdown } from '../utils/wiki-internal-clipboard';
import {
  focusAfter,
  focusBlock,
  focusNone,
  type WikiFocusTarget,
} from './wiki-editor-selection';

export type WikiEditorSnapshot = {
  blocks: WikiBlock[];
  activeBlockId: string;
  /** Canonical Markdown captured at load or after a successful save. */
  baselineMarkdown: string;
};

export type WikiCommandStatus =
  | 'ok'
  | 'not_found'
  | 'invalid'
  | 'unsupported'
  | 'rejected';

export type WikiCommandResult = {
  status: WikiCommandStatus;
  snapshot: WikiEditorSnapshot;
  focus: WikiFocusTarget;
  message?: string;
};

export type WikiInsertSplit = {
  before: string;
  after: string;
} | null;

function renumber(blocks: WikiBlock[]): WikiBlock[] {
  return blocks.map((block, position) => ({ ...block, position }));
}

function emptyTextBlock(id: string): TextBlock {
  return { id, position: 0, type: 'text', markdown: '' };
}

export function ensureEditorBlocks(markdown: string, nextId: () => string): WikiBlock[] {
  const blocks = markdownToBlocks(markdown);
  if (blocks.length > 0) return renumber(blocks);
  return renumber([emptyTextBlock(nextId())]);
}

export function createSnapshot(markdown: string, nextId: () => string): WikiEditorSnapshot {
  const blocks = ensureEditorBlocks(markdown, nextId);
  const baselineMarkdown = normalizeWikiMarkdown(markdown);
  const activeBlockId = blocks.find((b) => b.type === 'text')?.id ?? blocks[0]?.id ?? '';
  return { blocks, activeBlockId, baselineMarkdown };
}

export function serializeCanonicalMarkdown(blocks: WikiBlock[]): string {
  return normalizeWikiMarkdown(blocksToMarkdown(blocks));
}

export function getSnapshotMarkdown(snapshot: WikiEditorSnapshot): string {
  return blocksToMarkdown(snapshot.blocks);
}

/** True when canonical body differs from the baseline captured at load/save. */
export function isDirty(snapshot: WikiEditorSnapshot, currentMarkdown?: string): boolean {
  const current =
    currentMarkdown !== undefined
      ? normalizeWikiMarkdown(currentMarkdown)
      : serializeCanonicalMarkdown(snapshot.blocks);
  return current !== snapshot.baselineMarkdown;
}

export function markClean(snapshot: WikiEditorSnapshot, markdown?: string): WikiEditorSnapshot {
  const baselineMarkdown =
    markdown !== undefined
      ? normalizeWikiMarkdown(markdown)
      : serializeCanonicalMarkdown(snapshot.blocks);
  return { ...snapshot, baselineMarkdown };
}

function ok(
  snapshot: WikiEditorSnapshot,
  focus: WikiFocusTarget = focusNone()
): WikiCommandResult {
  return { status: 'ok', snapshot, focus };
}

function fail(
  snapshot: WikiEditorSnapshot,
  status: Exclude<WikiCommandStatus, 'ok'>,
  message: string
): WikiCommandResult {
  return { status, snapshot, focus: focusNone(), message };
}

export function flushActiveText(
  snapshot: WikiEditorSnapshot,
  activeMarkdown: string | null | undefined
): WikiCommandResult {
  if (activeMarkdown === null || activeMarkdown === undefined || !snapshot.activeBlockId) {
    return ok(snapshot);
  }
  const blocks = snapshot.blocks.map((block) =>
    block.id === snapshot.activeBlockId && block.type === 'text'
      ? { ...block, markdown: activeMarkdown }
      : block
  );
  return ok({ ...snapshot, blocks: renumber(blocks) });
}

export function setActiveBlock(
  snapshot: WikiEditorSnapshot,
  blockId: string,
  flushedActiveMarkdown?: string | null
): WikiCommandResult {
  const flushed = flushActiveText(snapshot, flushedActiveMarkdown).snapshot;
  const exists = flushed.blocks.some((b) => b.id === blockId);
  if (!exists) return fail(flushed, 'not_found', `Block ${blockId} not found`);
  return ok({ ...flushed, activeBlockId: blockId }, focusBlock(blockId));
}

export function deleteBlock(
  snapshot: WikiEditorSnapshot,
  blockId: string,
  nextId: () => string,
  flushedActiveMarkdown?: string | null
): WikiCommandResult {
  const flushed = flushActiveText(snapshot, flushedActiveMarkdown).snapshot;
  if (!flushed.blocks.some((b) => b.id === blockId)) {
    return fail(flushed, 'not_found', `Block ${blockId} not found`);
  }
  const filtered = flushed.blocks.filter((b) => b.id !== blockId);
  const blocks = filtered.length > 0 ? renumber(filtered) : renumber([emptyTextBlock(nextId())]);
  const activeBlockId =
    blockId === flushed.activeBlockId
      ? blocks.find((b) => b.type === 'text')?.id ?? blocks[0]?.id ?? ''
      : flushed.activeBlockId;
  return ok(
    { ...flushed, blocks, activeBlockId },
    activeBlockId ? focusBlock(activeBlockId) : focusNone()
  );
}

export function duplicateBlock(
  snapshot: WikiEditorSnapshot,
  blockId: string,
  nextId: () => string,
  flushedActiveMarkdown?: string | null
): WikiCommandResult {
  const flushed = flushActiveText(snapshot, flushedActiveMarkdown).snapshot;
  const index = flushed.blocks.findIndex((b) => b.id === blockId);
  if (index < 0) return fail(flushed, 'not_found', `Block ${blockId} not found`);
  const source = flushed.blocks[index];
  /** NG-772-P8B — deep clone via markdown so tables/layouts do not share nested refs. */
  const copies = cloneWikiBlocksViaMarkdown([source], nextId);
  if (copies.length === 0) return fail(flushed, 'invalid', 'Nothing to duplicate');
  const blocks = renumber([
    ...flushed.blocks.slice(0, index + 1),
    ...copies,
    ...flushed.blocks.slice(index + 1),
  ]);
  return ok(
    { ...flushed, blocks, activeBlockId: copies[0]?.id ?? flushed.activeBlockId },
    focusAfter(blockId)
  );
}

/**
 * Insert blocks at the active text boundary. Optional split mirrors Toast
 * `splitMarkdownForBlockInsert` (before/after caret).
 */
export function insertBlocks(
  snapshot: WikiEditorSnapshot,
  insertion: WikiBlock[],
  nextId: () => string,
  options?: {
    flushedActiveMarkdown?: string | null;
    split?: WikiInsertSplit;
  }
): WikiCommandResult {
  if (insertion.length === 0) return fail(snapshot, 'invalid', 'Nothing to insert');
  const flushed = flushActiveText(snapshot, options?.flushedActiveMarkdown).snapshot;
  const activeIndex = flushed.blocks.findIndex((b) => b.id === flushed.activeBlockId);

  if (activeIndex < 0) {
    const blocks = renumber([...flushed.blocks, ...insertion]);
    const last = insertion[insertion.length - 1];
    const afterText = blocks.find(
      (b, i) => i > blocks.findIndex((x) => x.id === last.id) && b.type === 'text'
    );
    return ok(
      { ...flushed, blocks, activeBlockId: afterText?.id ?? flushed.activeBlockId },
      afterText ? focusBlock(afterText.id) : focusNone()
    );
  }

  const split = options?.split ?? null;
  if (!split) {
    const blocks = renumber([
      ...flushed.blocks.slice(0, activeIndex + 1),
      ...insertion,
      ...flushed.blocks.slice(activeIndex + 1),
    ]);
    const trailing = blocks.find(
      (b, i) =>
        i > activeIndex + insertion.length && b.type === 'text'
    );
    return ok(
      {
        ...flushed,
        blocks,
        activeBlockId: trailing?.id ?? flushed.activeBlockId,
      },
      trailing ? focusBlock(trailing.id) : focusNone()
    );
  }

  const beforeBlock: TextBlock = {
    id: flushed.activeBlockId || nextId(),
    position: 0,
    type: 'text',
    markdown: split.before,
  };
  const afterBlock: TextBlock = {
    id: nextId(),
    position: 0,
    type: 'text',
    markdown: split.after,
  };
  const replacement: WikiBlock[] = [
    ...(split.before.trim() ? [beforeBlock] : []),
    ...insertion,
    afterBlock,
  ];
  const blocks = renumber([
    ...flushed.blocks.slice(0, activeIndex),
    ...replacement,
    ...flushed.blocks.slice(activeIndex + 1),
  ]);
  return ok(
    { ...flushed, blocks, activeBlockId: afterBlock.id },
    focusBlock(afterBlock.id)
  );
}

export function moveBlock(
  snapshot: WikiEditorSnapshot,
  blockId: string,
  toIndex: number,
  flushedActiveMarkdown?: string | null
): WikiCommandResult {
  const flushed = flushActiveText(snapshot, flushedActiveMarkdown).snapshot;
  const fromIndex = flushed.blocks.findIndex((b) => b.id === blockId);
  if (fromIndex < 0) return fail(flushed, 'not_found', `Block ${blockId} not found`);
  if (toIndex < 0 || toIndex >= flushed.blocks.length) {
    return fail(flushed, 'invalid', `Destination index ${toIndex} out of range`);
  }
  if (fromIndex === toIndex) return ok(flushed, focusBlock(blockId));
  const next = [...flushed.blocks];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return ok({ ...flushed, blocks: renumber(next) }, focusBlock(blockId));
}

/** Layout columns land in P4; adapter reserves the command shape now. */
export function moveBlockToColumn(
  snapshot: WikiEditorSnapshot,
  _blockId: string,
  _columnId: string,
  _toIndex: number
): WikiCommandResult {
  return fail(snapshot, 'unsupported', 'Column move requires layout macro (NG-772-P4)');
}

export function configureMacro(
  snapshot: WikiEditorSnapshot,
  blockId: string,
  patch: Partial<MacroBlock>,
  flushedActiveMarkdown?: string | null
): WikiCommandResult {
  const flushed = flushActiveText(snapshot, flushedActiveMarkdown).snapshot;
  const index = flushed.blocks.findIndex((b) => b.id === blockId);
  if (index < 0) return fail(flushed, 'not_found', `Block ${blockId} not found`);
  const block = flushed.blocks[index];
  if (block.type !== 'macro') return fail(flushed, 'invalid', 'Not a macro block');
  const next: MacroBlock = {
    ...block,
    ...patch,
    type: 'macro',
    attributes: patch.attributes ?? block.attributes,
  };
  const blocks = renumber(
    flushed.blocks.map((b, i) => (i === index ? next : b))
  );
  return ok({ ...flushed, blocks }, focusBlock(blockId));
}

/**
 * Apply a single-paragraph edit for fixture tests: replace the first text block's
 * markdown (or append a text block). Used to prove unrelated tokens survive.
 */
export function editFirstTextParagraph(
  snapshot: WikiEditorSnapshot,
  nextParagraphMarkdown: string,
  nextId: () => string
): WikiCommandResult {
  const index = snapshot.blocks.findIndex((b) => b.type === 'text');
  if (index < 0) {
    return insertBlocks(snapshot, [
      { id: nextId(), position: 0, type: 'text', markdown: nextParagraphMarkdown },
    ], nextId);
  }
  const blocks = renumber(
    snapshot.blocks.map((b, i) =>
      i === index && b.type === 'text' ? { ...b, markdown: nextParagraphMarkdown } : b
    )
  );
  return ok({ ...snapshot, blocks, activeBlockId: blocks[index].id }, focusBlock(blocks[index].id));
}
