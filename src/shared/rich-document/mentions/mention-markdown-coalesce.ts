import { mergeActivityMentionTokensInMarkdown } from './mention-markdown-merge';
import { buildActivityMentionMarkdown } from './mention-markdown';

/** @deprecated Use mergeActivityMentionTokensInMarkdown — tail inject removed (NGB-054 A7.4). */
export function coalesceActivityMentionsInMarkdown(toastMd: string, trustedMd: string): string {
  return mergeActivityMentionTokensInMarkdown(toastMd, trustedMd);
}

export function rebuildActivityMentionTag(payload: Parameters<typeof buildActivityMentionMarkdown>[0]): string {
  return buildActivityMentionMarkdown(payload);
}
