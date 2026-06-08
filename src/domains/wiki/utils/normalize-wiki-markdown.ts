import { normalizeRichMarkdown } from '../../../shared/rich-document/serializer/normalize-rich-markdown';
import { sanitizeActivityMentionsForLoad } from '../../../shared/rich-document/mentions/mention-sanitize-load';

/** NG-512 / NG-517 — delegate to shared normalizer. */
export function normalizeWikiMarkdown(input: string): string {
  return normalizeRichMarkdown(sanitizeActivityMentionsForLoad(input));
}

export function markdownByteLength(markdown: string): number {
  return new TextEncoder().encode(markdown).length;
}

export const WIKI_SOFT_WARN_MARKDOWN_BYTES = 250 * 1024;

export function isLargeWikiDocument(markdown: string): boolean {
  return markdownByteLength(markdown) >= WIKI_SOFT_WARN_MARKDOWN_BYTES;
}
