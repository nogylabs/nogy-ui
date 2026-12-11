const WIKI_ATTACHMENT_ID_FROM_PATH =
  /^\/api\/wiki\/attachments\/([0-9a-f-]{36})\/download/i;

const ACTIVITY_ATTACHMENT_FROM_PATH =
  /^\/api\/activities\/([0-9a-f-]{36})\/attachments\/([0-9a-f-]{36})\/download/i;

function parseAttachmentIdFromPathOrUrl(src: string): string | null {
  const trimmed = src.trim();
  const path = trimmed.startsWith('http')
    ? (() => {
        try {
          const u = new URL(trimmed);
          return `${u.pathname}${u.search}`;
        } catch {
          return trimmed;
        }
      })()
    : trimmed;
  const wiki = WIKI_ATTACHMENT_ID_FROM_PATH.exec(path)?.[1];
  if (wiki) return wiki;
  return ACTIVITY_ATTACHMENT_FROM_PATH.exec(path)?.[2] ?? null;
}

/** Canonical stored src for activity attachment images (NG-610). */
export function toRelativeActivityAttachmentSrc(
  activityId: string,
  attachmentId: string,
): string {
  return `/api/activities/${activityId}/attachments/${attachmentId}/download`;
}

function attachmentPathOnly(src: string): string {
  const trimmed = src.trim();
  if (trimmed.startsWith('http')) {
    try {
      const u = new URL(trimmed);
      return `${u.pathname}${u.search}`;
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

/** MVP1 primary match key for layout persistence (NG-517 / NG-610). */
export function normalizePersistSrc(src: string, attachmentId?: string): string {
  const trimmed = src.trim();
  if (!trimmed) return trimmed;
  const path = attachmentPathOnly(trimmed);
  const activity = ACTIVITY_ATTACHMENT_FROM_PATH.exec(path);
  if (activity) {
    return toRelativeActivityAttachmentSrc(activity[1], activity[2]);
  }
  if (path.startsWith('/api/wiki/attachments/')) {
    return toRelativeWikiAttachmentSrc(path, attachmentId);
  }
  const id = attachmentId ?? parseAttachmentIdFromPathOrUrl(trimmed);
  if (id) return toRelativeWikiAttachmentSrc(trimmed, id);
  return trimmed;
}

/** Canonical stored src: always `/api/wiki/attachments/…` (never absolute host). */
export function toRelativeWikiAttachmentSrc(src: string, attachmentId?: string): string {
  const trimmed = src.trim();
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const u = new URL(trimmed);
      if (u.pathname.startsWith('/api/wiki/attachments/')) {
        return `${u.pathname}${u.search}`;
      }
    }
  } catch {
    /* not a URL */
  }
  if (trimmed.startsWith('/api/wiki/attachments/')) return trimmed;
  const id = attachmentId ?? parseAttachmentIdFromPathOrUrl(trimmed);
  if (id) return `/api/wiki/attachments/${id}/download?variant=preview`;
  return trimmed;
}

export function normalizeAttachmentUrlsInMarkdown(markdown: string): string {
  let md = markdown;
  md = md.replace(
    /src="https?:\/\/[^/]+(\/api\/wiki\/attachments\/[^"]+)"/gi,
    'src="$1"'
  );
  md = md.replace(
    /data-wiki-persist-src="https?:\/\/[^/]+(\/api\/wiki\/attachments\/[^"]+)"/gi,
    'data-wiki-persist-src="$1"'
  );
  md = md.replace(
    /]\(https?:\/\/[^/]+(\/api\/wiki\/attachments\/[^)]+)\)/gi,
    ']($1)'
  );
  md = md.replace(
    /src="https?:\/\/[^/]+(\/api\/activities\/[^/]+\/attachments\/[^"]+)"/gi,
    'src="$1"'
  );
  md = md.replace(
    /data-(?:nogy|nogira)-persist-src="https?:\/\/[^/]+(\/api\/activities\/[^"]+)"/gi,
    'data-(?:nogy|nogira)-persist-src="$1"'
  );
  md = md.replace(
    /]\(https?:\/\/[^/]+(\/api\/activities\/[^/]+\/attachments\/[^)]+)\)/gi,
    ']($1)'
  );
  return md;
}
