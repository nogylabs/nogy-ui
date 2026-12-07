import type { ActivityMentionPayload } from './mention-types';
import {
  ACTIVITY_MENTION_ANCHOR_RE,
  WHITEBOARD_MENTION_TOKEN_RE,
  buildWhiteboardActivityMentionToken,
} from './mention-markdown';
import { parseActivityMentionHref } from './mention-href-codec';
import { convertActivityMentionEditorAnchorsToTokens } from './activity-mention-display';
import { convertUserMentionAnchorsToTokens } from './user-mention-display';

/** Strip React/hydration leakage and broken partial anchor tails (NGB-054 A7.6). */
export function stripCorruptActivityMentionHtml(md: string): string {
  let out = md;
  out = out.replace(/<span[^>]*role="button"[^>]*>[\s\S]*?<\/span>/gi, '');
  out = out.replace(/<<a\s+href=/gi, '<a href=');
  out = out.replace(
    /(?<!<a[^>]{0,200})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/activities\/[A-Z][A-Z0-9]*-\d+"?>[^<\n]*/gi,
    '',
  );
  out = out.replace(/<a\s+[^>]*href="[^"]*\n[^"]*"[^>]*>[\s\S]*?(?:<\/a>|$)/gi, '');
  return out;
}

function parseAnchorToPayload(fullTag: string, href: string, text: string): ActivityMentionPayload | null {
  const fromHref = parseActivityMentionHref(href.replace(/&amp;/g, '&'));
  if (!fromHref) return null;
  const titleMatch = text.replace(/<[^>]+>/g, '').match(/^[A-Z][A-Z0-9]*-\d+:\s*(.+)$/);
  const title = titleMatch?.[1]?.trim() || fromHref.title || text.trim();
  return {
    kind: 'activity',
    activityId: fromHref.activityId,
    key: fromHref.key,
    title,
    workspaceId: fromHref.workspaceId,
    workspaceName: fromHref.workspaceName,
    activityTypeIcon: fromHref.activityTypeIcon,
    activityTypeColor: fromHref.activityTypeColor,
    activityTypeName: fromHref.activityTypeName,
    status: fromHref.status,
    statusCategory: fromHref.statusCategory,
    statusColor: fromHref.statusColor,
  };
}

/** Convert legacy `?ngm=1` anchors to stable tokens; strip broken HTML. */
export function convertActivityAnchorsToTokens(md: string): string {
  const anchorRe = new RegExp(ACTIVITY_MENTION_ANCHOR_RE.source, 'gi');
  return md.replace(anchorRe, (tag, href: string, text: string) => {
    const payload = parseAnchorToPayload(tag, href, text);
    if (!payload?.activityId || !payload.key || !payload.workspaceId) return '';
    return buildWhiteboardActivityMentionToken(payload);
  });
}

/** Load-time repair: tokens canonical; legacy anchors upgraded; corrupt HTML removed. */
export function sanitizeActivityMentionsForLoad(md: string): string {
  // Display anchors first — before stripCorrupt removes nested chip/card HTML (NG-788-P2A/P2B).
  let out = convertUserMentionAnchorsToTokens(md);
  out = convertActivityMentionEditorAnchorsToTokens(out);
  out = stripCorruptActivityMentionHtml(out);
  out = convertActivityAnchorsToTokens(out);
  out = stripCorruptActivityMentionHtml(out);
  return out;
}

/**
 * Editor display seed for Toast (NG-788-P2B).
 * Keep canonical `{{nogira-mention:…}}` tokens so widgetRules can build inline atoms.
 * Legacy HTML anchors are upgraded to tokens on load; do not re-emit placeholder anchors.
 */
export function prepareMentionsForEditorDisplay(md: string): string {
  return sanitizeActivityMentionsForLoad(md);
}

export function extractActivityMentionTokenStrings(markdown: string): string[] {
  const tokens: string[] = [];
  const re = new RegExp(WHITEBOARD_MENTION_TOKEN_RE.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = re.exec(markdown)) !== null) {
    tokens.push(match[0]);
  }
  return tokens;
}

/** Canonical save shape: stable tokens only, no raw mention `<a>` HTML. */
export function canonicalizeActivityMentionsInMarkdown(md: string): string {
  let out = sanitizeActivityMentionsForLoad(md);
  out = convertUserMentionAnchorsToTokens(out);
  out = convertActivityMentionEditorAnchorsToTokens(out);
  out = convertActivityAnchorsToTokens(out);
  return out;
}
