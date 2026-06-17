import { normalizeRichMarkdown } from '../../../shared/rich-document/serializer/normalize-rich-markdown';
import { sanitizeActivityMentionsForLoad } from '../../../shared/rich-document/mentions/mention-sanitize-load';
import { blocksToMarkdown } from '../blocks/wiki-block-serialize';
import { markdownToBlocks } from '../blocks/wiki-block-parse';
import {
  canonicalizeWikiHorizontalRules,
} from './wiki-horizontal-rule';

/** NG-512 / NG-517 — delegate to shared normalizer; NG-722-P16 HR canonicalization. */
export function normalizeWikiMarkdown(input: string): string {
  const sanitized = sanitizeActivityMentionsForLoad(input);
  const withCanonicalHr = canonicalizeWikiHorizontalRules(sanitized);
  const normalized = normalizeRichMarkdown(withCanonicalHr);
  return blocksToMarkdown(markdownToBlocks(normalized));
}

export function markdownByteLength(markdown: string): number {
  return new TextEncoder().encode(markdown).length;
}

export const WIKI_SOFT_WARN_MARKDOWN_BYTES = 250 * 1024;

export function isLargeWikiDocument(markdown: string): boolean {
  return markdownByteLength(markdown) >= WIKI_SOFT_WARN_MARKDOWN_BYTES;
}
