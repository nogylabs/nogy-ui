import { createRoot, type Root } from 'react-dom/client';
import InlineActivityReferenceCard from './InlineActivityReferenceCard';
import {
  mergeTitleIntoMentionPayload,
  parseActivityMentionHref,
  parsePlainActivityMentionLink,
} from './mention-href-codec';

const hydratedRoots = new WeakMap<HTMLElement, Root>();

function renderCard(
  el: HTMLElement,
  payload: NonNullable<ReturnType<typeof parseActivityMentionHref>>,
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

/** Paint inline activity reference cards on Toast editor anchors (href ?ngm=1 or legacy plain links). */
export function hydrateActivityMentionSpans(editorRoot: HTMLElement | null): void {
  if (!editorRoot) return;

  const anchors = editorRoot.querySelectorAll<HTMLAnchorElement>(
    'a[href*="/activities/"]:not([data-nogira-mention-hydrated="1"])',
  );

  anchors.forEach((el) => {
    const href = el.getAttribute('href') ?? '';
    const text = el.textContent ?? '';
    let payload = parseActivityMentionHref(href) ?? parsePlainActivityMentionLink(href, text);
    if (!payload) return;

    payload = mergeTitleIntoMentionPayload(payload, text);
    el.setAttribute('data-nogira-mention-hydrated', '1');
    el.classList.add('nogira-inline-activity-ref');
    el.setAttribute('contenteditable', 'false');
    renderCard(el, payload);
  });
}
