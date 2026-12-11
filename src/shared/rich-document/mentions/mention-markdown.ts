import type {
  ActivityMentionPayload,
  MentionPayload,
  WhiteboardMentionPayload,
  WikiMentionPayload,
} from './mention-types';
import {
  buildActivityMentionHref,
  mergeTitleIntoMentionPayload,
  parseActivityMentionHref,
} from './mention-href-codec';
import { canonicalMentionTokensToViewSpans } from './canonical-mention-token';
import { MENTION_PREFIX_GROUP, MENTION_TOKEN_PREFIX } from './mention-token-prefix';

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

/** Activity mention anchors — href carries metadata (?ngm=1) for Toast round-trip. */
export const ACTIVITY_MENTION_ANCHOR_RE = new RegExp(
  '<a\\s+[^>]*href="([^"]*\\/workspaces\\/[^"]+\\/activities\\/[^"]+)"[^>]*>([\\s\\S]*?)<\\/a>',
  'gi',
);

/** Legacy data-attr mentions (span/div/anchor). */
export const LEGACY_MENTION_TAG_RE =
  /<(?:a|span|div)[^>]*data-nogira-mention="(activity|wiki|whiteboard)"[^>]*>[\s\S]*?<\/(?:a|span|div)>/gi;

export const MENTION_TAG_RE = LEGACY_MENTION_TAG_RE;

const PLAIN_ACTIVITY_KEY_RE = /\b[A-Z][A-Z0-9]*-\d+\b/g;

export function buildActivityMentionMarkdown(payload: ActivityMentionPayload): string {
  return buildWhiteboardActivityMentionToken(payload);
}

/** Alias — canonical wiki/wiki insert token (NGB-054 A7.2). */
export const buildActivityMentionToken = buildActivityMentionMarkdown;

export function buildWikiMentionMarkdown(payload: WikiMentionPayload): string {
  return `<div data-nogira-mention="wiki" data-page-id="${escapeAttr(payload.pageId)}" data-page-title="${escapeAttr(payload.title)}" data-workspace-id="${escapeAttr(payload.workspaceId)}" class="nogira-mention-wiki"></div>`;
}

export function buildWhiteboardMentionMarkdown(payload: WhiteboardMentionPayload): string {
  return `<div data-nogira-mention="whiteboard" data-whiteboard-id="${escapeAttr(payload.whiteboardId)}" data-whiteboard-title="${escapeAttr(payload.title)}" data-workspace-id="${escapeAttr(payload.workspaceId)}" class="nogira-mention-whiteboard"></div>`;
}

function readAttr(attrs: string, name: string): string {
  const re = new RegExp(`${name}="([^"]*)"`, 'i');
  const match = attrs.match(re);
  return match?.[1]?.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') ?? '';
}

function parseLegacyMentionTag(match: string): MentionPayload | null {
  const kindMatch = match.match(/data-nogira-mention="(activity|wiki|whiteboard)"/i);
  const kind = kindMatch?.[1];
  if (kind === 'activity') {
    const activityId = readAttr(match, 'data-activity-id');
    const key = readAttr(match, 'data-activity-key');
    const title = readAttr(match, 'data-activity-title');
    const workspaceId = readAttr(match, 'data-workspace-id');
    if (!activityId || !key || !title || !workspaceId) return null;
    return {
      kind: 'activity',
      activityId,
      key,
      title,
      workspaceId,
      workspaceName: readAttr(match, 'data-workspace-name') || undefined,
      activityTypeIcon: readAttr(match, 'data-activity-type-icon') || undefined,
      activityTypeColor: readAttr(match, 'data-activity-type-color') || undefined,
      activityTypeName: readAttr(match, 'data-activity-type-name') || undefined,
      status: readAttr(match, 'data-status') || undefined,
      statusCategory: readAttr(match, 'data-status-category') || undefined,
      statusColor: readAttr(match, 'data-status-color') || undefined,
      priority: readAttr(match, 'data-priority') || undefined,
    };
  }
  if (kind === 'wiki') {
    const pageId = readAttr(match, 'data-page-id');
    const title = readAttr(match, 'data-page-title');
    const workspaceId = readAttr(match, 'data-workspace-id');
    if (!pageId || !title || !workspaceId) return null;
    return { kind: 'wiki', pageId, title, workspaceId };
  }
  if (kind === 'whiteboard') {
    const whiteboardId = readAttr(match, 'data-whiteboard-id');
    const title = readAttr(match, 'data-whiteboard-title');
    const workspaceId = readAttr(match, 'data-workspace-id');
    if (!whiteboardId || !title || !workspaceId) return null;
    return { kind: 'whiteboard', whiteboardId, title, workspaceId };
  }
  return null;
}

function parseActivityMentionAnchorTag(fullTag: string, href: string, linkText: string): ActivityMentionPayload | null {
  const fromHref = parseActivityMentionHref(href.replace(/&amp;/g, '&'));
  if (fromHref) {
    return mergeTitleIntoMentionPayload(fromHref, linkText.replace(/<[^>]+>/g, ''));
  }
  const legacy = parseLegacyMentionTag(fullTag);
  if (legacy?.kind === 'activity') return legacy;
  return null;
}

export function parseActivityMentionBlocks(markdown: string): ActivityMentionPayload[] {
  const items: ActivityMentionPayload[] = [];
  const seen = new Set<string>();

  const tokenRe = new RegExp(WHITEBOARD_MENTION_TOKEN_RE.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(markdown)) !== null) {
    const payload = activityMentionPayloadFromTokenMatch(match);
    const activityId = payload.activityId;
    if (!seen.has(activityId)) {
      seen.add(activityId);
      items.push(payload);
    }
  }

  const anchorRe = new RegExp(ACTIVITY_MENTION_ANCHOR_RE.source, 'gi');
  while ((match = anchorRe.exec(markdown)) !== null) {
    const href = match[1].replace(/&amp;/g, '&');
    const text = match[2].replace(/<[^>]+>/g, '');
    const parsed = parseActivityMentionAnchorTag(match[0], href, text);
    if (parsed && !seen.has(parsed.activityId || `${parsed.workspaceId}:${parsed.key}`)) {
      seen.add(parsed.activityId || `${parsed.workspaceId}:${parsed.key}`);
      items.push(parsed);
    }
  }

  const legacyRe = new RegExp(LEGACY_MENTION_TAG_RE.source, 'gi');
  while ((match = legacyRe.exec(markdown)) !== null) {
    const parsed = parseLegacyMentionTag(match[0]);
    if (parsed?.kind === 'activity' && !seen.has(parsed.activityId)) {
      seen.add(parsed.activityId);
      items.push(parsed);
    }
  }

  return items;
}

export function parseMentionBlocks(markdown: string): MentionPayload[] {
  const activities = parseActivityMentionBlocks(markdown);
  const items: MentionPayload[] = [...activities];

  const re = new RegExp(LEGACY_MENTION_TAG_RE.source, 'gi');
  let match: RegExpExecArray | null;
  while ((match = re.exec(markdown)) !== null) {
    const parsed = parseLegacyMentionTag(match[0]);
    if (parsed && parsed.kind !== 'activity') items.push(parsed);
  }
  return items;
}

export function stripMentionBlocks(markdown: string): string {
  return markdown
    .replace(WHITEBOARD_MENTION_TOKEN_RE, '')
    .replace(ACTIVITY_MENTION_ANCHOR_RE, (tag) => {
      const m = tag.match(/href="([^"]+)"/i);
      if (m && parseActivityMentionHref(m[1].replace(/&amp;/g, '&'))) return '';
      return tag;
    })
    .replace(LEGACY_MENTION_TAG_RE, '');
}

export function normalizeActivityMentionSpansInMarkdown(markdown: string): string {
  return markdown.replace(new RegExp(WHITEBOARD_MENTION_TOKEN_RE.source, 'g'), (token) => token);
}

export function plainActivityKeysOutsideMentions(markdown: string): string[] {
  const stripped = stripMentionBlocks(markdown);
  const keys = new Set<string>();
  let match: RegExpExecArray | null;
  const re = new RegExp(PLAIN_ACTIVITY_KEY_RE.source, 'g');
  while ((match = re.exec(stripped)) !== null) {
    keys.add(match[0]);
  }
  return [...keys];
}

export function markdownHasExplicitMentionBlocks(markdown: string): boolean {
  return parseActivityMentionBlocks(markdown).length > 0 || LEGACY_MENTION_TAG_RE.test(markdown);
}

export const WHITEBOARD_MENTION_TOKEN_RE = new RegExp(
  `\\{\\{${MENTION_PREFIX_GROUP}:activity:([^:{}]+):([^:{}]+):([^:{}]+):([^:{}]+)(?::([^:]*):([^:]*):([^:]*):([^:]*):([^:]*))?\\}\\}`,
  'g',
);

function encodeTokenMetaPart(value?: string): string {
  return encodeURIComponent(value ?? '');
}

function decodeTokenMetaPart(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function activityMentionPayloadFromTokenMatch(match: RegExpExecArray): ActivityMentionPayload {
  return {
    kind: 'activity',
    activityId: match[1],
    key: match[2],
    title: match[3],
    workspaceId: match[4],
    activityTypeIcon: decodeTokenMetaPart(match[5]),
    activityTypeColor: decodeTokenMetaPart(match[6]),
    status: decodeTokenMetaPart(match[7]),
    statusCategory: decodeTokenMetaPart(match[8]),
    statusColor: decodeTokenMetaPart(match[9]),
  };
}

export function buildWhiteboardActivityMentionToken(payload: ActivityMentionPayload): string {
  const base = `{{${MENTION_TOKEN_PREFIX}:activity:${payload.activityId}:${payload.key}:${payload.title}:${payload.workspaceId}`;
  const hasMeta =
    payload.activityTypeIcon ||
    payload.activityTypeColor ||
    payload.status ||
    payload.statusCategory ||
    payload.statusColor;
  if (!hasMeta) return `${base}}}`;
  return `${base}:${encodeTokenMetaPart(payload.activityTypeIcon)}:${encodeTokenMetaPart(payload.activityTypeColor)}:${encodeTokenMetaPart(payload.status)}:${encodeTokenMetaPart(payload.statusCategory)}:${encodeTokenMetaPart(payload.statusColor)}}}`;
}

function mentionSpanFromPayload(payload: ActivityMentionPayload): string {
  const attrs = [
    ['data-nogira-mention', 'activity'],
    ['data-activity-id', payload.activityId],
    ['data-activity-key', payload.key],
    ['data-activity-title', payload.title],
    ['data-workspace-id', payload.workspaceId],
    ['data-activity-type-icon', payload.activityTypeIcon],
    ['data-activity-type-color', payload.activityTypeColor],
    ['data-status', payload.status],
    ['data-status-category', payload.statusCategory],
    ['data-status-color', payload.statusColor],
  ]
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}="${escapeAttr(value!)}"`)
    .join(' ');
  return `<span ${attrs}></span>`;
}

export function parseWhiteboardMentionTokens(content: string): ActivityMentionPayload[] {
  const items: ActivityMentionPayload[] = [];
  let match: RegExpExecArray | null;
  const re = new RegExp(WHITEBOARD_MENTION_TOKEN_RE.source, 'g');
  while ((match = re.exec(content)) !== null) {
    items.push(activityMentionPayloadFromTokenMatch(match));
  }
  return items;
}

export function stripWhiteboardMentionTokens(content: string): string {
  return content.replace(WHITEBOARD_MENTION_TOKEN_RE, '');
}

/** View-only: map stable tokens to legacy spans for ReactMarkdown card handler. */
export function activityMentionTokensToViewSpans(markdown: string): string {
  // Canonical two-UUID tokens first (NG-788), then legacy multi-field activity tokens.
  const withCanonical = canonicalMentionTokensToViewSpans(markdown);
  const re = new RegExp(WHITEBOARD_MENTION_TOKEN_RE.source, 'g');
  return withCanonical.replace(re, (full, ...groups) =>
    mentionSpanFromPayload(
      activityMentionPayloadFromTokenMatch([full, ...groups] as unknown as RegExpExecArray),
    ),
  );
}

export { parseActivityMentionHref, parsePlainActivityMentionLink } from './mention-href-codec';
