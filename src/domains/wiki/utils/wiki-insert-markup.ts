export const WIKI_IMAGE_INSERT_WIDTH = 700;

function escapeAttr(value: string): string {
  return value.replace(/"/g, '&quot;').replace(/</g, '');
}

function escapeMarkdownLinkText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/]/g, '\\]');
}

/** Locked NG-513 image syntax — internal wiki attachment URL only. */
export function buildWikiImageInsertMarkup(attachmentId: string, alt: string): string {
  const src = `/api/wiki/attachments/${attachmentId}/download?variant=preview`;
  return `<img src="${src}" width="${WIKI_IMAGE_INSERT_WIDTH}" alt="${escapeAttr(alt)}" />`;
}

export function buildWikiFileLinkMarkup(attachmentId: string, fileName: string): string {
  const href = `/api/wiki/attachments/${attachmentId}/download?variant=original`;
  return `[${escapeMarkdownLinkText(fileName)}](${href})`;
}

const WIKI_ATTACHMENT_SRC =
  /^\/api\/wiki\/attachments\/[0-9a-f-]{36}\/download(\?variant=(preview|original))?$/i;

export function isInternalWikiAttachmentSrc(src: string | undefined): boolean {
  if (!src) return false;
  try {
    const path = src.startsWith('http') ? new URL(src).pathname + new URL(src).search : src;
    return WIKI_ATTACHMENT_SRC.test(path);
  } catch {
    return WIKI_ATTACHMENT_SRC.test(src);
  }
}

export function parseWikiAttachmentIdFromSrc(src: string): string | null {
  const path = src.startsWith('http') ? (() => { try { return new URL(src).pathname; } catch { return src; } })() : src;
  const m = /^\/api\/wiki\/attachments\/([0-9a-f-]{36})\/download/i.exec(path);
  return m?.[1] ?? null;
}
