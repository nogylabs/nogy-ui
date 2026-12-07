import { createRoot, type Root } from 'react-dom/client';
import { UserSelectorChip } from '../../components/UserSelector';
import { fetchPublicProfile } from '../../lib/public-profile-api';
import { fetchActivityMentionCardSnapshot } from './activity-mention-card-api';
import { parseActivityMentionEditorHref } from './activity-mention-display';
import InlineActivityReferenceCard from './InlineActivityReferenceCard';
import {
  mergeTitleIntoMentionPayload,
  parseActivityMentionHref,
  parsePlainActivityMentionLink,
} from './mention-href-codec';
import { parseUserMentionHref } from './user-mention-display';

const hydratedRoots = new WeakMap<HTMLElement, Root>();
const userLabelCache = new Map<string, { fullName: string | null; avatarFileId?: string | null }>();

function renderCard(
  el: HTMLElement,
  payload: {
    key: string;
    title: string;
    status?: string;
    statusCategory?: string;
    statusColor?: string;
    activityTypeIcon?: string;
    activityTypeColor?: string;
    activityId?: string;
    workspaceId?: string;
  },
) {
  let root = hydratedRoots.get(el);
  if (!root) {
    root = createRoot(el);
    hydratedRoots.set(el, root);
  }

  root.render(
    <InlineActivityReferenceCard
      keyLabel={payload.key}
      title={payload.title}
      statusName={payload.status || undefined}
      statusCategory={payload.statusCategory || undefined}
      statusColor={payload.statusColor || undefined}
      activityTypeIcon={payload.activityTypeIcon || undefined}
      activityTypeColor={payload.activityTypeColor || undefined}
      activityId={payload.activityId || undefined}
      workspaceId={payload.workspaceId}
    />,
  );
}

/** Paint inline activity reference tags on Toast editor anchors (NG-788-P2B). */
export function hydrateActivityMentionSpans(editorRoot: HTMLElement | null): void {
  if (!editorRoot) return;

  const anchors = editorRoot.querySelectorAll<HTMLAnchorElement>(
    'a[href*="/activities/"]:not([data-nogira-mention-hydrated="1"])',
  );

  anchors.forEach((el) => {
    const href = el.getAttribute('href') ?? '';
    const text = el.textContent ?? '';
    const editorParts = parseActivityMentionEditorHref(href);
    let payload = editorParts
      ? {
          kind: 'activity' as const,
          activityId: editorParts.activityId,
          key: editorParts.key,
          title: text.replace(/^[A-Z][A-Z0-9]*-\d+:\s*/, '').trim() || editorParts.title,
          workspaceId: editorParts.workspaceId,
        }
      : parseActivityMentionHref(href) ?? parsePlainActivityMentionLink(href, text);
    if (!payload) return;

    payload = mergeTitleIntoMentionPayload(payload, text);
    el.setAttribute('data-nogira-mention-hydrated', '1');
    el.classList.add('nogira-inline-activity-ref');
    el.setAttribute('contenteditable', 'false');
    renderCard(el, payload);

    const activityId = payload.activityId;
    if (!activityId) return;
    void fetchActivityMentionCardSnapshot(activityId)
      .then((snap) => {
        renderCard(el, {
          ...payload,
          key: snap.key || payload.key,
          title: snap.title || payload.title,
          status: snap.statusName,
          statusCategory: snap.statusCategory,
          statusColor: snap.statusColor,
          activityTypeIcon: snap.activityTypeIcon,
          activityTypeColor: snap.activityTypeColor,
          activityId,
        });
      })
      .catch(() => {
        /* keep placeholder card */
      });
  });
}

function renderUserChip(
  el: HTMLElement,
  userId: string,
  label: string,
  avatarFileId?: string | null,
) {
  let root = hydratedRoots.get(el);
  if (!root) {
    root = createRoot(el);
    hydratedRoots.set(el, root);
  }
  root.render(
    <UserSelectorChip
      user={{
        id: userId,
        email: '',
        fullName: label,
        avatarFileId: avatarFileId ?? null,
        lifecycleStatus: 'ACTIVE',
      }}
    />,
  );
}

/** Paint assignee-style chips on user mention anchors in Toast (NG-788-P2A). */
export function hydrateUserMentionSpans(editorRoot: HTMLElement | null): void {
  if (!editorRoot) return;

  const anchors = editorRoot.querySelectorAll<HTMLAnchorElement>(
    'a[href*="/account/"]:not([data-nogira-user-mention-hydrated="1"])',
  );

  anchors.forEach((el) => {
    const href = el.getAttribute('href') ?? '';
    const parsed = parseUserMentionHref(href);
    if (!parsed) return;

    el.setAttribute('data-nogira-user-mention-hydrated', '1');
    el.setAttribute('contenteditable', 'false');
    el.classList.add('nogira-inline-user-mention');

    const cached = userLabelCache.get(parsed.userId);
    const initialLabel =
      cached?.fullName ||
      el.getAttribute('data-user-label') ||
      el.textContent?.replace(/^@/, '').trim() ||
      'User';
    renderUserChip(el, parsed.userId, initialLabel, cached?.avatarFileId);

    if (cached) return;
    void fetchPublicProfile(parsed.userId)
      .then((profile) => {
        userLabelCache.set(parsed.userId, {
          fullName: profile.fullName,
          avatarFileId: profile.avatarFileId ?? null,
        });
        renderUserChip(
          el,
          parsed.userId,
          profile.fullName?.trim() || 'User',
          profile.avatarFileId ?? null,
        );
      })
      .catch(() => {
        /* keep placeholder chip */
      });
  });
}
