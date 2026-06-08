import { isCorruptedEditorMarkdown } from '../slash/insert-mention-at-selection';
import {
  canonicalizeActivityMentionsInMarkdown,
  extractActivityMentionTokenStrings,
  stripCorruptActivityMentionHtml,
} from './mention-sanitize-load';

/**
 * Preserve trusted activity tokens when Toast round-trips prose (NGB-054 A7.4).
 * No tail injection — if Toast drops a token, keep trusted markdown.
 */
export function mergeActivityMentionTokensInMarkdown(toastMd: string, trustedMd: string): string {
  if (isCorruptedEditorMarkdown(toastMd)) {
    return canonicalizeActivityMentionsInMarkdown(trustedMd);
  }

  const required = extractActivityMentionTokenStrings(trustedMd);
  if (required.length === 0) {
    return stripCorruptActivityMentionHtml(toastMd);
  }

  for (const token of required) {
    if (!toastMd.includes(token)) {
      return canonicalizeActivityMentionsInMarkdown(trustedMd);
    }
  }

  return canonicalizeActivityMentionsInMarkdown(toastMd);
}
