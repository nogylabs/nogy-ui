import { fetchWikiAttachmentBlob } from '../api/wiki-attachments-api';
import { isInternalWikiAttachmentSrc, parseWikiAttachmentIdFromSrc } from './wiki-insert-markup';
import {
  isAllowedExternalImageSrc,
  toWikiStoredImageSrc,
  type WikiImageAlign,
  type WikiImageCrop,
} from './wiki-image-markdown';
import { serializeRichDocument } from '../../../shared/rich-document/serializer/rich-document-serializer';
import {
  applyCropStylesToElement,
  collectImageHintsFromEditorRoot,
  getPersistSrcFromElement,
  parseAlignFromElement,
  parseCropFromElement,
  RICH_IMG_ALIGN_ATTR,
  RICH_IMG_ATTACHMENT_ID_ATTR,
  RICH_IMG_PERSIST_SRC_ATTR,
  RICH_IMG_CROP_H,
  RICH_IMG_CROP_W,
  RICH_IMG_CROP_X,
  RICH_IMG_CROP_Y,
} from '../../../shared/rich-document/image/collect-image-hints';
import { readCropFromFragment } from '../../../shared/rich-document/serializer/image-markdown-helpers';
import {
  applyLayoutFromMarkdownToDom,
  resolveLiveEditorImage,
  resolveLiveEditorImageBySrc,
} from '../../../shared/rich-document/image/apply-layout-from-markdown';

export {
  RICH_IMG_PERSIST_SRC_ATTR as WIKI_IMG_PERSIST_SRC_ATTR,
  RICH_IMG_ATTACHMENT_ID_ATTR as WIKI_IMG_ATTACHMENT_ID_ATTR,
  RICH_IMG_ALIGN_ATTR as WIKI_IMG_ALIGN_ATTR,
};

const WIKI_IMG_BLOB_URL_ATTR = 'data-wiki-blob-url';

export function getWikiImagePersistSrc(img: HTMLImageElement): string {
  return getPersistSrcFromElement(img);
}

async function hydrateImageElement(img: HTMLImageElement): Promise<void> {
  if (img.classList.contains('ProseMirror-separator')) return;

  const rawSrc = img.getAttribute('src') || '';
  const attachmentId =
    img.getAttribute(RICH_IMG_ATTACHMENT_ID_ATTR) || parseWikiAttachmentIdFromSrc(rawSrc);

  if (!attachmentId) {
    const externalSrc = rawSrc.startsWith('blob:')
      ? img.getAttribute(RICH_IMG_PERSIST_SRC_ATTR) || ''
      : rawSrc;
    if (isAllowedExternalImageSrc(externalSrc)) {
      img.setAttribute(RICH_IMG_PERSIST_SRC_ATTR, externalSrc.trim());
      const fromFigure = parseAlignFromElement(img);
      if (fromFigure) img.setAttribute(RICH_IMG_ALIGN_ATTR, fromFigure);
      const crop = parseCropFromElement(img);
      if (crop) applyCropStylesToElement(img, crop);
      const widthAttr = img.getAttribute('width');
      if (widthAttr && !img.style.width) {
        const n = Number(widthAttr);
        if (Number.isFinite(n) && n > 0) img.style.width = `${n}px`;
      }
    }
    return;
  }

  if (!isInternalWikiAttachmentSrc(rawSrc || `/api/wiki/attachments/${attachmentId}/download`)) {
    return;
  }

  const persistSrc = toWikiStoredImageSrc(
    rawSrc.startsWith('blob:')
      ? `/api/wiki/attachments/${attachmentId}/download?variant=preview`
      : rawSrc
  );

  img.setAttribute(RICH_IMG_ATTACHMENT_ID_ATTR, attachmentId);
  img.setAttribute(RICH_IMG_PERSIST_SRC_ATTR, persistSrc);

  const needsAuthBlob =
    rawSrc.startsWith('blob:') ||
    rawSrc.startsWith('http') ||
    rawSrc.startsWith('/api/wiki/attachments/');

  if (!img.hasAttribute(RICH_IMG_ALIGN_ATTR)) {
    const fromFigure = parseAlignFromElement(img);
    if (fromFigure) img.setAttribute(RICH_IMG_ALIGN_ATTR, fromFigure);
  }

  const crop = parseCropFromElement(img);
  if (crop) applyCropStylesToElement(img, crop);

  const widthAttr = img.getAttribute('width');
  if (widthAttr && !img.style.width) {
    const n = Number(widthAttr);
    if (Number.isFinite(n) && n > 0) {
      img.style.width = `${n}px`;
    }
  }

  const existingBlob = img.getAttribute(WIKI_IMG_BLOB_URL_ATTR);
  if (existingBlob && img.src === existingBlob) {
    return;
  }

  if (!needsAuthBlob) {
    return;
  }

  const variant = persistSrc.includes('variant=original') ? 'original' : 'preview';

  try {
    const blob = await fetchWikiAttachmentBlob(attachmentId, variant);
    if (existingBlob) {
      URL.revokeObjectURL(existingBlob);
    }
    const blobUrl = URL.createObjectURL(blob);
    img.setAttribute(WIKI_IMG_BLOB_URL_ATTR, blobUrl);
    img.src = blobUrl;
  } catch {
    /* keep broken icon */
  }
}

export async function hydrateWikiEditorImages(root: HTMLElement | null): Promise<void> {
  if (!root) return;
  const imgs = root.querySelectorAll<HTMLImageElement>('.ProseMirror img');
  await Promise.all(Array.from(imgs).map((img) => hydrateImageElement(img)));
}

export function parseWikiImageAlignFromElement(img: HTMLImageElement): WikiImageAlign | undefined {
  return parseAlignFromElement(img);
}

export function parseWikiImageCropFromElement(img: HTMLImageElement): WikiImageCrop | undefined {
  return parseCropFromElement(img);
}

export function setWikiImageAlignOnElement(img: HTMLImageElement, align: WikiImageAlign): void {
  img.setAttribute(RICH_IMG_ALIGN_ATTR, align);
  const figure = img.closest('figure');
  if (figure) {
    figure.className = `nogira-img-align-${align}`;
  }
}

export function setWikiImageCropOnElement(
  img: HTMLImageElement,
  crop: WikiImageCrop | null
): void {
  applyCropStylesToElement(img, crop);
}

/** NG-517 — canonical serialize (DOM hints only, not source of truth). */
export function mergeWikiEditorImageStateIntoMarkdown(
  root: HTMLElement | null,
  markdown: string
): string {
  return serializeRichDocument(markdown, root);
}

export {
  collectImageHintsFromEditorRoot,
  readCropFromFragment,
  applyLayoutFromMarkdownToDom,
  resolveLiveEditorImage,
  resolveLiveEditorImageBySrc,
};

export function revokeWikiEditorImageBlobs(root: HTMLElement | null): void {
  if (!root) return;
  root.querySelectorAll<HTMLImageElement>('img[data-wiki-blob-url]').forEach((img) => {
    const blob = img.getAttribute(WIKI_IMG_BLOB_URL_ATTR);
    if (blob) {
      URL.revokeObjectURL(blob);
      img.removeAttribute(WIKI_IMG_BLOB_URL_ATTR);
    }
  });
}
