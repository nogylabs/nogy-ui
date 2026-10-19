import type { Element } from 'hast';
import { isInternalWikiAttachmentSrc } from './wiki-insert-markup';

/** Read a data-* attribute from a hast element (NG-517 view pipeline). */
export function hastDataAttr(
  node: Element | undefined,
  name: string
): string | undefined {
  if (!node?.properties) return undefined;
  const props = node.properties;
  const camel = name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  const raw = props[name] ?? props[camel];
  if (Array.isArray(raw)) return String(raw[0]);
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'number') return String(raw);
  return undefined;
}

/** Never render blob:/data: in view — resolve to /api/wiki/attachments/… when possible. */
export function resolveWikiImageSrcForView(
  src: string,
  node: Element | undefined
): string | null {
  if (isInternalWikiAttachmentSrc(src)) return src;

  const persist = hastDataAttr(node, 'data-wiki-persist-src');
  if (persist && isInternalWikiAttachmentSrc(persist)) return persist;

  const attachmentId = hastDataAttr(node, 'data-wiki-attachment-id');
  if (attachmentId) {
    return `/api/wiki/attachments/${attachmentId}/download?variant=preview`;
  }

  if (src.startsWith('blob:') || src.startsWith('data:')) {
    return null;
  }

  return src;
}
