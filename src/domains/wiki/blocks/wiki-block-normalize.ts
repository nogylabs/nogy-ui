import { blocksToMarkdown } from './wiki-block-serialize';
import { markdownToBlocks } from './wiki-block-parse';

/**
 * P8-R keeps the normalizer intentionally tiny: parse and serialize must be
 * idempotent before the editor shell is allowed to change markdown.
 */
export function normalizeWikiBlocksMarkdown(markdown: string): string {
  return blocksToMarkdown(markdownToBlocks(markdown));
}
