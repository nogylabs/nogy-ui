import { buildCanonicalUserMentionToken, CANONICAL_MENTION_TOKEN_RE, isUuid } from './canonical-mention-token';

const USER_MENTION_ANCHOR_RE =
  /<a\s+[^>]*href="([^"]*\/account\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Toast-safe editor display for a user mention (NG-788-P2A). Storage stays canonical token. */
export function buildUserMentionEditorMarkup(params: {
  userId: string;
  occurrenceId: string;
  label: string;
}): string {
  const label = params.label.trim() || 'User';
  const href = `/account/${encodeURIComponent(params.userId)}?ngm=user&oid=${encodeURIComponent(params.occurrenceId)}`;
  return `<a href="${escapeAttr(href)}" data-nogira-mention="user" data-user-id="${escapeAttr(params.userId)}" data-occurrence-id="${escapeAttr(params.occurrenceId)}" class="nogira-inline-user-mention">@${escapeHtmlText(label)}</a>`;
}

export function parseUserMentionHref(href: string): { userId: string; occurrenceId: string } | null {
  if (!href?.trim()) return null;
  let url: URL;
  try {
    url = new URL(href.replace(/&amp;/g, '&'), 'https://nogira.local');
  } catch {
    return null;
  }
  if (url.searchParams.get('ngm') !== 'user') return null;
  const pathMatch = url.pathname.match(/^\/account\/([^/]+)$/);
  if (!pathMatch) return null;
  const userId = decodeURIComponent(pathMatch[1]);
  const occurrenceId = url.searchParams.get('oid') ?? '';
  if (!isUuid(userId) || !isUuid(occurrenceId)) return null;
  return { userId, occurrenceId };
}

/** Convert Toast/editor user anchors back to canonical tokens for save. */
export function convertUserMentionAnchorsToTokens(md: string): string {
  const re = new RegExp(USER_MENTION_ANCHOR_RE.source, 'gi');
  return md.replace(re, (_tag, href: string) => {
    const parsed = parseUserMentionHref(href);
    if (!parsed) return '';
    return buildCanonicalUserMentionToken(parsed.userId, parsed.occurrenceId);
  });
}

/** Load into editor: canonical user tokens → display anchors (label placeholder until hydrate). */
export function convertCanonicalUserTokensToEditorMarkup(md: string): string {
  const re = new RegExp(CANONICAL_MENTION_TOKEN_RE.source, 'g');
  return md.replace(re, (full, kind: string, targetId: string, occurrenceId: string) => {
    if (kind !== 'user') return full;
    return buildUserMentionEditorMarkup({
      userId: targetId,
      occurrenceId,
      label: 'User',
    });
  });
}
