/**
 * Canonical tagging tokens (NG-788 / NGF-018).
 * Form: {{nogira-mention:user|activity:<targetId>:<occurrenceId>}}
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const CANONICAL_MENTION_TOKEN_RE =
  /\{\{nogira-mention:(user|activity):([0-9a-fA-F-]{36}):([0-9a-fA-F-]{36})\}\}/g;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function newOccurrenceId(): string {
  return crypto.randomUUID();
}

export function buildCanonicalUserMentionToken(userId: string, occurrenceId = newOccurrenceId()): string {
  if (!isUuid(userId) || !isUuid(occurrenceId)) {
    throw new Error('user mention token requires UUID userId and occurrenceId');
  }
  return `{{nogira-mention:user:${userId}:${occurrenceId}}}`;
}

export function buildCanonicalActivityMentionToken(
  activityId: string,
  occurrenceId = newOccurrenceId(),
): string {
  if (!isUuid(activityId) || !isUuid(occurrenceId)) {
    throw new Error('activity mention token requires UUID activityId and occurrenceId');
  }
  return `{{nogira-mention:activity:${activityId}:${occurrenceId}}}`;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** View-only spans so ReactMarkdown can render pills (tokens stay in stored markdown). */
export function canonicalMentionTokensToViewSpans(markdown: string): string {
  const re = new RegExp(CANONICAL_MENTION_TOKEN_RE.source, 'g');
  return markdown.replace(re, (_full, kind: string, targetId: string, occurrenceId: string) => {
    if (kind === 'user') {
      return `<span data-nogira-mention="user" data-user-id="${escapeAttr(targetId)}" data-occurrence-id="${escapeAttr(occurrenceId)}"></span>`;
    }
    return `<span data-nogira-mention="activity" data-activity-id="${escapeAttr(targetId)}" data-occurrence-id="${escapeAttr(occurrenceId)}"></span>`;
  });
}
