const ATTACHMENT_ID_FROM_PATH =
  /^\/api\/wiki\/attachments\/([0-9a-f-]{36})\/download/i;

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
  return ATTACHMENT_ID_FROM_PATH.exec(path)?.[1] ?? null;
}

/** MVP1 primary match key for layout persistence (NG-517 Phase 3). */
export function normalizePersistSrc(src: string, attachmentId?: string): string {
  const trimmed = src.trim();
  if (!trimmed) return trimmed;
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
  return md;
}
