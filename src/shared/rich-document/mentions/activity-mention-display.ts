import {
  buildCanonicalActivityMentionToken,
  CANONICAL_MENTION_TOKEN_RE,
  isUuid,
} from './canonical-mention-token';
import { ACTIVITY_MENTION_ANCHOR_RE } from './mention-markdown';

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

export type ActivityMentionEditorParts = {
  activityId: string;
  occurrenceId: string;
  workspaceId: string;
  key: string;
  title: string;
};

/**
 * Toast-safe editor display for an activity mention (NG-788-P2B).
 * Storage stays canonical `{{nogy-mention:activity:<id>:<occurrenceId>}}`.
 * Uses ngm=activity (distinct from legacy ngm=1 enrich links).
 */
export function buildActivityMentionEditorMarkup(params: ActivityMentionEditorParts): string {
  const key = params.key.trim() || 'Activity';
  const title = params.title.trim() || key;
  const href =
    `/workspaces/${encodeURIComponent(params.workspaceId)}/activities/${encodeURIComponent(params.activityId)}` +
    `?ngm=activity&aid=${encodeURIComponent(params.activityId)}&oid=${encodeURIComponent(params.occurrenceId)}`;
  const label = `${key}: ${title}`;
  return `<a href="${escapeAttr(href)}" data-nogy-mention="activity" data-activity-id="${escapeAttr(params.activityId)}" data-occurrence-id="${escapeAttr(params.occurrenceId)}" class="nogy-inline-activity-ref">${escapeHtmlText(label)}</a>`;
}

export function parseActivityMentionEditorHref(href: string): ActivityMentionEditorParts | null {
  if (!href?.trim()) return null;
  let url: URL;
  try {
    url = new URL(href.replace(/&amp;/g, '&'), 'https://nogira.local');
  } catch {
    return null;
  }
  if (url.searchParams.get('ngm') !== 'activity') return null;
  const pathMatch = url.pathname.match(/^\/workspaces\/([^/]+)\/activities\/([^/]+)$/);
  if (!pathMatch) return null;
  const workspaceId = decodeURIComponent(pathMatch[1]);
  const key = decodeURIComponent(pathMatch[2]);
  const activityId = url.searchParams.get('aid') ?? '';
  const occurrenceId = url.searchParams.get('oid') ?? '';
  if (!isUuid(activityId) || !isUuid(occurrenceId) || !workspaceId || !key) return null;
  return {
    activityId,
    occurrenceId,
    workspaceId,
    key,
    title: key,
  };
}

/** Convert Toast/editor activity display anchors back to canonical occurrence tokens. */
export function convertActivityMentionEditorAnchorsToTokens(md: string): string {
  const re = new RegExp(ACTIVITY_MENTION_ANCHOR_RE.source, 'gi');
  return md.replace(re, (_tag, href: string) => {
    const parsed = parseActivityMentionEditorHref(href);
    if (!parsed) return _tag; // leave legacy ngm=1 for other converters
    return buildCanonicalActivityMentionToken(parsed.activityId, parsed.occurrenceId);
  });
}

/**
 * Load into editor: canonical activity tokens → display anchors.
 * Label is a placeholder until hydrate fetches key/summary.
 */
export function convertCanonicalActivityTokensToEditorMarkup(
  md: string,
  workspaceIdFallback?: string | null,
): string {
  const ws = workspaceIdFallback?.trim() || '00000000-0000-4000-8000-000000000000';
  const re = new RegExp(CANONICAL_MENTION_TOKEN_RE.source, 'g');
  return md.replace(re, (full, kind: string, targetId: string, occurrenceId: string) => {
    if (kind !== 'activity') return full;
    return buildActivityMentionEditorMarkup({
      activityId: targetId,
      occurrenceId,
      workspaceId: ws,
      key: 'Activity',
      title: '…',
    });
  });
}
