import type { ActivityMentionPayload } from './mention-types';

/** Toast WYSIWYG preserves href + link text only — metadata lives in query params (ngm=1). */
const NGM = 'ngm';

export function buildActivityMentionHref(payload: ActivityMentionPayload): string {
  const base = `/workspaces/${payload.workspaceId}/activities/${encodeURIComponent(payload.activityId)}`;
  const q = new URLSearchParams();
  q.set(NGM, '1');
  q.set('aid', payload.activityId);
  if (payload.activityTypeIcon) q.set('ati', payload.activityTypeIcon);
  if (payload.activityTypeColor) q.set('atc', payload.activityTypeColor);
  if (payload.activityTypeName) q.set('atn', payload.activityTypeName);
  if (payload.status) q.set('st', payload.status);
  if (payload.statusCategory) q.set('stc', payload.statusCategory);
  if (payload.statusColor) q.set('stco', payload.statusColor);
  if (payload.workspaceName) q.set('wsn', payload.workspaceName);
  return `${base}?${q.toString()}`;
}

export function parseActivityMentionHref(href: string): ActivityMentionPayload | null {
  if (!href?.trim()) return null;
  let url: URL;
  try {
    url = new URL(href, 'https://nogira.local');
  } catch {
    return null;
  }
  if (url.searchParams.get(NGM) !== '1') return null;

  const pathMatch = url.pathname.match(/^\/workspaces\/([^/]+)\/activities\/([^/]+)$/);
  if (!pathMatch) return null;

  const workspaceId = decodeURIComponent(pathMatch[1]);
  const key = decodeURIComponent(pathMatch[2]);
  const activityId = url.searchParams.get('aid') ?? '';
  if (!activityId) return null;

  return {
    kind: 'activity',
    activityId,
    key,
    title: url.searchParams.get('ttl') ?? key,
    workspaceId,
    workspaceName: url.searchParams.get('wsn') ?? undefined,
    activityTypeIcon: url.searchParams.get('ati') ?? undefined,
    activityTypeColor: url.searchParams.get('atc') ?? undefined,
    activityTypeName: url.searchParams.get('atn') ?? undefined,
    status: url.searchParams.get('st') ?? undefined,
    statusCategory: url.searchParams.get('stc') ?? undefined,
    statusColor: url.searchParams.get('stco') ?? undefined,
  };
}

/** Legacy Toast output: plain activity deep link + "KEY: title" label. */
export function parsePlainActivityMentionLink(
  href: string,
  linkText: string,
): ActivityMentionPayload | null {
  if (!href?.trim()) return null;
  let url: URL;
  try {
    url = new URL(href, 'https://nogira.local');
  } catch {
    return null;
  }
  if (url.searchParams.get(NGM) === '1') return null;

  const pathMatch = url.pathname.match(/^\/workspaces\/([^/]+)\/activities\/([^/]+)$/);
  if (!pathMatch) return null;

  const workspaceId = decodeURIComponent(pathMatch[1]);
  const key = decodeURIComponent(pathMatch[2]);
  const textMatch = linkText.trim().match(/^([A-Z][A-Z0-9]*-\d+):\s*(.+)$/);
  if (!textMatch || textMatch[1] !== key) return null;

  return {
    kind: 'activity',
    activityId: '',
    key,
    title: textMatch[2].trim(),
    workspaceId,
  };
}

export function activityMentionPath(payload: Pick<ActivityMentionPayload, 'workspaceId' | 'activityId'>): string {
  return `/workspaces/${payload.workspaceId}/activities/${encodeURIComponent(payload.activityId)}`;
}

export function mergeTitleIntoMentionPayload(
  payload: ActivityMentionPayload,
  linkText: string,
): ActivityMentionPayload {
  const textMatch = linkText.trim().match(/^([A-Z][A-Z0-9]*-\d+):\s*(.+)$/);
  if (textMatch && textMatch[1] === payload.key) {
    return { ...payload, title: textMatch[2].trim() };
  }
  return payload;
}
