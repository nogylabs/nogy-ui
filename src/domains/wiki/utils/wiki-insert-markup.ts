import {
  type WikiImageAlign,
  WIKI_IMAGE_INSERT_WIDTH,
  buildWikiImageBlockMarkup,
  wrapImageHtml,
} from './wiki-image-markdown';

export { WIKI_IMAGE_INSERT_WIDTH };

function escapeAttr(value: string): string {
  return value.replace(/"/g, '&quot;').replace(/</g, '');
}

function escapeMarkdownLinkText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/]/g, '\\]');
}

/** NG-772-P7 — GIFs must use original so animation is not flattened by preview WebP. */
export function wikiAttachmentImageVariant(mimeType?: string): 'preview' | 'original' {
  return (mimeType || '').toLowerCase() === 'image/gif' ? 'original' : 'preview';
}

export function wikiAttachmentImageSrc(
  attachmentId: string,
  mimeType?: string
): string {
  const variant = wikiAttachmentImageVariant(mimeType);
  return `/api/wiki/attachments/${attachmentId}/download?variant=${variant}`;
}

/** Locked NG-513 image syntax — internal wiki attachment URL only. */
export function buildWikiImageInsertMarkup(
  attachmentId: string,
  alt: string,
  width: number = WIKI_IMAGE_INSERT_WIDTH,
  align: WikiImageAlign = 'center',
  mimeType?: string
): string {
  const src = wikiAttachmentImageSrc(attachmentId, mimeType);
  const img = `<img src="${src}" width="${width}" alt="${escapeAttr(alt)}" />`;
  return buildWikiImageBlockMarkup(img, align);
}

export { wrapImageHtml };

export function buildWikiFileLinkMarkup(attachmentId: string, fileName: string): string {
  const href = `/api/wiki/attachments/${attachmentId}/download?variant=original`;
  return `[${escapeMarkdownLinkText(fileName)}](${href})`;
}

const WIKI_ATTACHMENT_SRC =
  /^\/api\/wiki\/attachments\/[0-9a-f-]{36}\/download(\?variant=(preview|original))?(&[_a-z]+=[^"&]*)?$/i;

export function isInternalWikiAttachmentSrc(src: string | undefined): boolean {
  if (!src) return false;
  try {
    const path = src.startsWith('http') ? new URL(src).pathname + new URL(src).search : src;
    return WIKI_ATTACHMENT_SRC.test(path);
  } catch {
    return WIKI_ATTACHMENT_SRC.test(src);
  }
}

export { parseWikiAttachmentIdFromSrc } from './wiki-image-markdown';
