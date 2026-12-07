/**
 * Toast widgetRules + WW→MD writer for canonical @user / #activity tags (NG-788-P2B / P2B-FIX).
 * Tokens stay in storage; edit mode paints resolved inline pills via widget toDOM.
 *
 * Isolation: every Toast Editor mount in the product must pass these rules (and the
 * matching customMarkdownRenderer). ConfirmationBodyEditor included — empty rules
 * would clear Toast's module-global setWidgetRules and poison open mention editors.
 */
import * as LucideIcons from 'lucide-react';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { dicebearIdenticonUrl } from '../../avatar/dicebearIdenticonUrl';
import { fetchUserAvatarBlob } from '../../avatar/fetchUserAvatarBlob';
import { fetchPublicProfile } from '../../lib/public-profile-api';
import { normalizeStatusCategory, STATUS_CATEGORY_META, statusColorStyles } from '../../lib/statusCategory';
import { fetchActivityMentionCardSnapshot } from './activity-mention-card-api';
import { CANONICAL_MENTION_TOKEN_RE, isUuid } from './canonical-mention-token';

export type MentionToastWidgetRule = {
  rule: RegExp;
  toDOM: (text: string) => HTMLElement;
};

/** Non-global — Toast uses .test(); a shared /g RegExp leaves lastIndex dirty across editors. */
const TOKEN_RULE =
  /\{\{nogira-mention:(user|activity):([0-9a-fA-F-]{36}):([0-9a-fA-F-]{36})\}\}/;

type ParsedMention = {
  kind: 'user' | 'activity';
  targetId: string;
  occurrenceId: string;
  token: string;
};

let lookupGeneration = 0;

/** Call when an editor host unmounts or switches so late lookups cannot paint stale DOM. */
export function bumpMentionWidgetLookupGeneration(): void {
  lookupGeneration += 1;
}

function extractToken(text: string): string | null {
  const unwrapped = String(text || '')
    .replace(/^\$\$widget\d+\s/, '')
    .replace(/\$\$$/, '');
  const m = unwrapped.match(TOKEN_RULE);
  return m ? m[0] : null;
}

function parseToken(token: string): ParsedMention | null {
  const m = String(token || '').match(TOKEN_RULE);
  if (!m) return null;
  const kind = m[1] as 'user' | 'activity';
  const targetId = m[2];
  const occurrenceId = m[3];
  if (!isUuid(targetId) || !isUuid(occurrenceId)) return null;
  return { kind, targetId, occurrenceId, token: m[0] };
}

function applyIfCurrent(el: HTMLElement, generation: number, apply: () => void): boolean {
  if (generation !== lookupGeneration) return false;
  if (!el.isConnected) return false;
  apply();
  return true;
}

function paintLucideIcon(host: HTMLElement, name: string | undefined, color: string | undefined): void {
  host.replaceChildren();
  const stroke = color || '#667085';
  if (!name) {
    host.textContent = '#';
    host.style.color = stroke;
    return;
  }
  const IconComponent = (LucideIcons as unknown as Record<string, ComponentType<Record<string, unknown>>>)[
    name
  ];
  if (!IconComponent) {
    host.textContent = '#';
    host.style.color = stroke;
    return;
  }
  host.style.color = stroke;
  host.innerHTML = renderToStaticMarkup(
    createElement(IconComponent, { size: 14, color: stroke, 'aria-hidden': true }),
  );
}

function buildUserShell(parsed: ParsedMention): HTMLElement {
  const el = document.createElement('span');
  el.className = 'nogira-inline-user-mention nogira-mention-toast-widget';
  el.dataset.nogiraMention = 'user';
  el.dataset.userId = parsed.targetId;
  el.dataset.occurrenceId = parsed.occurrenceId;

  const avatarWrap = document.createElement('span');
  avatarWrap.className = 'nogira-mention-avatar';
  const avatar = document.createElement('img');
  avatar.alt = '';
  avatar.src = dicebearIdenticonUrl(parsed.targetId);
  avatarWrap.appendChild(avatar);

  const label = document.createElement('span');
  label.className = 'nogira-mention-toast-widget-label';
  label.textContent = 'User';

  el.appendChild(avatarWrap);
  el.appendChild(label);
  return el;
}

function buildActivityShell(parsed: ParsedMention): HTMLElement {
  const el = document.createElement('span');
  el.className = 'nogira-inline-activity-ref nogira-mention-toast-widget';
  el.dataset.nogiraMention = 'activity';
  el.dataset.activityId = parsed.targetId;
  el.dataset.occurrenceId = parsed.occurrenceId;

  const icon = document.createElement('span');
  icon.className = 'nogira-inline-activity-ref-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '#';

  const text = document.createElement('span');
  text.className = 'nogira-inline-activity-ref-text';

  const key = document.createElement('span');
  key.className = 'nogira-inline-activity-ref-key';
  key.textContent = 'Activity';

  const sep = document.createElement('span');
  sep.className = 'nogira-inline-activity-ref-sep';
  sep.textContent = ': ';

  const title = document.createElement('span');
  title.className = 'nogira-inline-activity-ref-title';
  title.textContent = '…';

  text.appendChild(key);
  text.appendChild(sep);
  text.appendChild(title);

  const status = document.createElement('span');
  status.className = 'nogira-mention-toast-widget-status';
  status.hidden = true;

  el.appendChild(icon);
  el.appendChild(text);
  el.appendChild(status);
  return el;
}

function paintUserUnavailable(el: HTMLElement): void {
  const label = el.querySelector('.nogira-mention-toast-widget-label');
  if (label) label.textContent = 'Unavailable user';
  el.style.opacity = '0.75';
}

function paintActivityUnavailable(el: HTMLElement): void {
  const key = el.querySelector('.nogira-inline-activity-ref-key');
  const title = el.querySelector('.nogira-inline-activity-ref-title');
  if (key) key.textContent = 'Unavailable';
  if (title) title.textContent = 'activity';
  el.style.opacity = '0.75';
}

function scheduleUserResolve(el: HTMLElement, parsed: ParsedMention, generation: number): void {
  void fetchPublicProfile(parsed.targetId)
    .then(async (profile) => {
      const name = profile.fullName?.trim() || 'User';
      const fileId = profile.avatarFileId?.trim() || null;
      let objectUrl: string | undefined;
      if (fileId) {
        const blob = await fetchUserAvatarBlob(parsed.targetId, fileId);
        if (blob) objectUrl = URL.createObjectURL(blob);
      }
      applyIfCurrent(el, generation, () => {
        const label = el.querySelector('.nogira-mention-toast-widget-label');
        if (label) label.textContent = name;
        const img = el.querySelector('.nogira-mention-avatar img') as HTMLImageElement | null;
        if (img) {
          if (objectUrl) {
            const prev = img.dataset.blobUrl;
            if (prev) URL.revokeObjectURL(prev);
            img.dataset.blobUrl = objectUrl;
            img.src = objectUrl;
          } else {
            img.src = dicebearIdenticonUrl(parsed.targetId);
          }
        }
        el.title = name;
      });
      if (objectUrl && generation !== lookupGeneration) {
        URL.revokeObjectURL(objectUrl);
      }
    })
    .catch(() => {
      applyIfCurrent(el, generation, () => paintUserUnavailable(el));
    });
}

function paintOutlinedStatus(statusEl: HTMLElement, snap: {
  statusName?: string;
  statusCategory?: string;
  statusColor?: string;
}): void {
  if (!snap.statusName) {
    statusEl.hidden = true;
    return;
  }
  const cat = normalizeStatusCategory(snap.statusCategory);
  const meta = STATUS_CATEGORY_META[cat];
  let colors = statusColorStyles(meta.color);
  let borderColor = colors.text;
  const raw = snap.statusColor?.trim();
  if (raw?.startsWith('#')) {
    borderColor = raw;
    colors = { background: colors.background, text: raw };
  }
  statusEl.hidden = false;
  statusEl.textContent = snap.statusName;
  statusEl.style.cssText = [
    'display:inline-block',
    'padding:1px 6px',
    'border-radius:999px',
    'font-size:10px',
    'font-weight:600',
    'line-height:14px',
    `background:${colors.background}`,
    `color:${colors.text}`,
    `border:1px solid ${borderColor}66`,
    'max-width:140px',
    'overflow:hidden',
    'text-overflow:ellipsis',
    'white-space:nowrap',
    'flex-shrink:0',
  ].join(';');
}

function scheduleActivityResolve(el: HTMLElement, parsed: ParsedMention, generation: number): void {
  void fetchActivityMentionCardSnapshot(parsed.targetId)
    .then((snap) => {
      applyIfCurrent(el, generation, () => {
        const keyEl = el.querySelector('.nogira-inline-activity-ref-key');
        const titleEl = el.querySelector('.nogira-inline-activity-ref-title');
        const key = snap.key?.trim() || 'Activity';
        const title = snap.title?.trim() || key;
        if (keyEl) keyEl.textContent = key;
        if (titleEl) titleEl.textContent = title;
        el.title = `${key}: ${title}`;
        const status = el.querySelector('.nogira-mention-toast-widget-status') as HTMLElement | null;
        if (status) paintOutlinedStatus(status, snap);
        const icon = el.querySelector('.nogira-inline-activity-ref-icon') as HTMLElement | null;
        if (icon) paintLucideIcon(icon, snap.activityTypeIcon, snap.activityTypeColor);
      });
    })
    .catch(() => {
      applyIfCurrent(el, generation, () => paintActivityUnavailable(el));
    });
}

function mentionToDOM(text: string): HTMLElement {
  const token = extractToken(text);
  const parsed = token ? parseToken(token) : null;
  if (!parsed) {
    const span = document.createElement('span');
    span.textContent = String(text || '');
    return span;
  }
  const generation = lookupGeneration;
  if (parsed.kind === 'user') {
    const el = buildUserShell(parsed);
    scheduleUserResolve(el, parsed, generation);
    return el;
  }
  const el = buildActivityShell(parsed);
  scheduleActivityResolve(el, parsed, generation);
  return el;
}

/** Fresh RegExp instance per call — required for multi-editor Toast safety. */
export function createMentionToastWidgetRules(): MentionToastWidgetRule[] {
  return [
    {
      rule: new RegExp(TOKEN_RULE.source),
      toDOM: mentionToDOM,
    },
  ];
}

/**
 * Toast customMarkdownRenderer.widget — must return `{ text }`, not a bare string.
 * Stock WW→MD otherwise emits `$$widgetN …$$` wrappers.
 */
export function createMentionToastMarkdownRenderer(): {
  widget: (nodeInfo: { node?: { textContent?: string | null } }) => { text: string };
} {
  return {
    widget(nodeInfo) {
      const token = extractToken(nodeInfo?.node?.textContent || '');
      if (token && parseToken(token)) return { text: token };
      return { text: '' };
    },
  };
}

/** True when markdown still contains a recognizable canonical mention token. */
export function markdownHasCanonicalMentionToken(md: string): boolean {
  const re = new RegExp(CANONICAL_MENTION_TOKEN_RE.source);
  return re.test(md);
}
