import type { RichImageAlign, RichImageCrop, RichImageNode } from '../types';
import { normalizePersistSrc } from '../serializer/attachment-src-path';
import {
  isAllowedExternalImageSrc,
  parseAttachmentIdFromSrc,
} from '../serializer/image-markdown-helpers';
import {
  parseAlignFromElement,
  parseCropFromElement,
  RICH_IMG_PERSIST_SRC_ATTR,
  RICH_IMG_ATTACHMENT_ID_ATTR,
} from './collect-image-hints';
import { snapImageWidth, RICH_IMAGE_DEFAULT_WIDTH } from './rich-image-layout';

export { normalizePersistSrc } from '../serializer/attachment-src-path';

function readWidthFromElement(img: HTMLImageElement): number | undefined {
  const attr = img.getAttribute('width');
  if (attr) {
    const n = Number(attr);
    if (Number.isFinite(n) && n > 0) return snapImageWidth(n);
  }
  const styleW = img.style.width;
  if (styleW.endsWith('px')) {
    const n = Number.parseFloat(styleW);
    if (Number.isFinite(n) && n > 0) return snapImageWidth(n);
  }
  if (img.offsetWidth > 0) return snapImageWidth(img.offsetWidth);
  return undefined;
}

export function richImageNodeFromElement(img: HTMLImageElement): RichImageNode | null {
  if (
    img.classList.contains('ProseMirror-separator') ||
    img.classList.contains('ProseMirror-trailingBreak')
  ) {
    return null;
  }

  const rawSrc = img.getAttribute('src') || '';
  if (rawSrc.startsWith('blob:')) {
    const persisted = img.getAttribute(RICH_IMG_PERSIST_SRC_ATTR);
    if (!persisted) return null;
    const attachmentId =
      img.getAttribute(RICH_IMG_ATTACHMENT_ID_ATTR) ||
      parseAttachmentIdFromSrc(persisted) ||
      undefined;
    return {
      persistSrc: normalizePersistSrc(persisted, attachmentId ?? undefined),
      width: readWidthFromElement(img) ?? RICH_IMAGE_DEFAULT_WIDTH,
      align: parseAlignFromElement(img) ?? 'center',
      alt: img.getAttribute('alt') || undefined,
      crop: parseCropFromElement(img) ?? null,
      attachmentId: attachmentId ?? undefined,
    };
  }

  const attachmentId =
    img.getAttribute(RICH_IMG_ATTACHMENT_ID_ATTR) ||
    parseAttachmentIdFromSrc(rawSrc) ||
    undefined;
  const persistSrc = normalizePersistSrc(
    img.getAttribute(RICH_IMG_PERSIST_SRC_ATTR) || rawSrc,
    attachmentId ?? undefined
  );

  if (!persistSrc) return null;
  if (!attachmentId && !isAllowedExternalImageSrc(persistSrc) && !parseAttachmentIdFromSrc(persistSrc)) {
    return null;
  }

  return {
    persistSrc,
    width: readWidthFromElement(img) ?? RICH_IMAGE_DEFAULT_WIDTH,
    align: parseAlignFromElement(img) ?? 'center',
    alt: img.getAttribute('alt') || undefined,
    crop: parseCropFromElement(img) ?? null,
    attachmentId: attachmentId ?? undefined,
  };
}

export function richImageNodeFromMarkdownImgTag(
  tag: string,
  persistSrc: string
): RichImageNode {
  const attachmentId = parseAttachmentIdFromSrc(persistSrc) ?? undefined;
  const widthMatch = /width="(\d+)"/i.exec(tag);
  const altMatch = /alt="([^"]*)"/i.exec(tag);
  const align = (() => {
    const figureClass = /class="[^"]*(?:nogy|nogira|wiki)-img-align-(left|center|right)/i.exec(tag);
    if (figureClass) return figureClass[1].toLowerCase() as RichImageAlign;
    return 'center' as RichImageAlign;
  })();

  const crop = ((): RichImageCrop | null => {
    const x = /data-(?:nogy|nogira)-crop-x="([^"]+)"/i.exec(tag);
    const y = /data-(?:nogy|nogira)-crop-y="([^"]+)"/i.exec(tag);
    const w = /data-(?:nogy|nogira)-crop-width="([^"]+)"/i.exec(tag);
    const h = /data-(?:nogy|nogira)-crop-height="([^"]+)"/i.exec(tag);
    if (!x || !y || !w || !h) return null;
    return {
      x: Number(x[1]),
      y: Number(y[1]),
      width: Number(w[1]),
      height: Number(h[1]),
    };
  })();

  return {
    persistSrc: normalizePersistSrc(persistSrc, attachmentId),
    width: widthMatch ? snapImageWidth(Number(widthMatch[1])) : RICH_IMAGE_DEFAULT_WIDTH,
    align,
    alt: altMatch?.[1],
    crop,
    attachmentId,
  };
}
