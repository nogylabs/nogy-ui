import { parseAttachmentIdFromSrc } from './image-markdown-helpers';
import { normalizeAttachmentUrlsInMarkdown, toRelativeWikiAttachmentSrc } from './attachment-src-path';

const IMG_TAG_RE = /<img\b[^>]*\/?>/gi;
function readAttr(tag: string, name: string): string | undefined {
  const re = new RegExp(`${name}="([^"]*)"`, 'i');
  return re.exec(tag)?.[1];
}

function canonicalPersistSrc(attachmentId: string, explicit?: string): string {
  if (explicit) return toRelativeWikiAttachmentSrc(explicit, attachmentId);
  return `/api/wiki/attachments/${attachmentId}/download?variant=preview`;
}

export { normalizeAttachmentUrlsInMarkdown } from './attachment-src-path';

/** Replace blob:/data: img src with wiki attachment API URLs (NG-517). */
export function scrubImgTagEphemeralSrc(tag: string): string {
  if (!/src="(?:blob|data):/i.test(tag)) return tag;

  const persist = readAttr(tag, 'data-wiki-persist-src');
  const attachmentId =
    readAttr(tag, 'data-wiki-attachment-id') ||
    (persist ? parseAttachmentIdFromSrc(persist) : null);

  if (!attachmentId) {
    return tag.replace(/\s*src="(?:blob|data):[^"]*"/gi, '');
  }

  const apiSrc = canonicalPersistSrc(attachmentId, persist);
  return tag.replace(/src="(?:blob|data):[^"]*"/i, `src="${apiSrc}"`);
}

/** Scrub ephemeral image URLs from markdown/HTML before persist or view (NG-517). */
export function scrubEphemeralImageSrcInMarkdown(markdown: string): string {
  let md = markdown.replace(IMG_TAG_RE, (tag) => scrubImgTagEphemeralSrc(tag));
  md = normalizeAttachmentUrlsInMarkdown(md);
  return md;
}

export function markdownContainsEphemeralImageSrc(markdown: string): boolean {
  return /src="(?:blob|data):/i.test(markdown) || /!\[[^\]]*\]\((?:blob|data):/i.test(markdown);
}
