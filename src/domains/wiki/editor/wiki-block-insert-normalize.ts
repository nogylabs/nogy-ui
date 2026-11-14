import type { TextBlock, WikiBlock } from '../blocks/types';

export function isWhitespaceTextBlock(block: WikiBlock): block is TextBlock {
  return block.type === 'text' && block.markdown.trim() === '';
}

/** Drop empty text stubs from figure/table markdown parse before boundary insert. */
export function stripWhitespaceTextFromInsertion(blocks: WikiBlock[]): WikiBlock[] {
  return blocks.filter((block) => !isWhitespaceTextBlock(block));
}

/** Collapse runs of empty text blocks so image insert cannot leave a dead preview row. */
export function collapseAdjacentEmptyTextBlocks(blocks: WikiBlock[]): WikiBlock[] {
  const out: WikiBlock[] = [];
  for (const block of blocks) {
    if (
      isWhitespaceTextBlock(block) &&
      out.length > 0 &&
      isWhitespaceTextBlock(out[out.length - 1]!)
    ) {
      continue;
    }
    out.push(block);
  }
  return out;
}
