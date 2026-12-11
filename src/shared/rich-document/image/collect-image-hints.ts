import type { RichDocumentImageHint, RichImageAlign, RichImageCrop } from '../types';
import { parseAttachmentIdFromSrc } from '../serializer/image-markdown-helpers';
import { cropToObjectPosition, snapImageWidth } from './rich-image-layout';

export const RICH_IMG_PERSIST_SRC_ATTR = 'data-wiki-persist-src';
export const RICH_IMG_ATTACHMENT_ID_ATTR = 'data-wiki-attachment-id';
export const RICH_IMG_ALIGN_ATTR = 'data-wiki-align';
export const RICH_IMG_CROP_X = 'data-nogy-crop-x';
export const RICH_IMG_CROP_Y = 'data-nogy-crop-y';
export const RICH_IMG_CROP_W = 'data-nogy-crop-width';
export const RICH_IMG_CROP_H = 'data-nogy-crop-height';

function isEditorChromeImage(img: HTMLImageElement): boolean {
  return (
    img.classList.contains('ProseMirror-separator') ||
    img.classList.contains('ProseMirror-trailingBreak')
  );
}

function isWikiImageAlign(value: string | null): value is RichImageAlign {
  return value === 'left' || value === 'center' || value === 'right';
}

export function parseAlignFromElement(img: HTMLImageElement): RichImageAlign | undefined {
  const dataAlign = img.getAttribute(RICH_IMG_ALIGN_ATTR);
  if (isWikiImageAlign(dataAlign)) return dataAlign;
  const figure = img.closest('figure');
  const cls = figure?.className || '';
  if (cls.includes('nogy-img-align-left') || cls.includes('nogira-img-align-left') || cls.includes('wiki-img-align-left')) return 'left';
  if (cls.includes('nogy-img-align-right') || cls.includes('nogira-img-align-right') || cls.includes('wiki-img-align-right')) return 'right';
  if (cls.includes('nogy-img-align-center') || cls.includes('nogira-img-align-center') || cls.includes('wiki-img-align-center')) return 'center';
  return undefined;
}

export function parseCropFromElement(img: HTMLImageElement): RichImageCrop | undefined {
  const x = img.getAttribute(RICH_IMG_CROP_X) ?? img.getAttribute('data-nogira-crop-x');
  const y = img.getAttribute(RICH_IMG_CROP_Y) ?? img.getAttribute('data-nogira-crop-y');
  const w = img.getAttribute(RICH_IMG_CROP_W) ?? img.getAttribute('data-nogira-crop-width');
  const h = img.getAttribute(RICH_IMG_CROP_H) ?? img.getAttribute('data-nogira-crop-height');
  if (x == null || y == null || w == null || h == null) return undefined;
  return { x: Number(x), y: Number(y), width: Number(w), height: Number(h) };
}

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

export function getPersistSrcFromElement(img: HTMLImageElement): string {
  const persisted = img.getAttribute(RICH_IMG_PERSIST_SRC_ATTR);
  if (persisted) return persisted;
  const src = img.getAttribute('src') || '';
  if (src.startsWith('blob:')) return '';
  return src;
}

function resolveAttachmentId(img: HTMLImageElement): string | undefined {
  const explicit = img.getAttribute(RICH_IMG_ATTACHMENT_ID_ATTR);
  if (explicit) return explicit;
  const persist = getPersistSrcFromElement(img);
  if (persist) {
    const fromPersist = parseAttachmentIdFromSrc(persist);
    if (fromPersist) return fromPersist;
  }
  const src = img.getAttribute('src') || '';
  if (!src.startsWith('blob:')) {
    return parseAttachmentIdFromSrc(src) ?? undefined;
  }
  return undefined;
}

/** Collect editor-neutral hints from ProseMirror root (NG-517). */
export function collectImageHintsFromEditorRoot(root: HTMLElement | null): RichDocumentImageHint[] {
  if (!root) return [];
  const hints: RichDocumentImageHint[] = [];
  const imgs = root.querySelectorAll<HTMLImageElement>('.ProseMirror img');
  for (const img of imgs) {
    if (isEditorChromeImage(img)) continue;
    const attachmentId = resolveAttachmentId(img);
    const persistSrc = getPersistSrcFromElement(img);
    if (!attachmentId && !persistSrc) continue;
    const width = readWidthFromElement(img);
    const align = parseAlignFromElement(img);
    const crop = parseCropFromElement(img);
    if (width == null && align == null && crop == null) continue;
    hints.push({
      attachmentId,
      persistSrc,
      alt: img.getAttribute('alt') || undefined,
      width,
      align,
      crop: crop ?? null,
    });
  }
  return hints;
}

export function applyCropStylesToElement(img: HTMLImageElement, crop: RichImageCrop | null | undefined): void {
  if (!crop) {
    img.removeAttribute(RICH_IMG_CROP_X);
    img.removeAttribute(RICH_IMG_CROP_Y);
    img.removeAttribute(RICH_IMG_CROP_W);
    img.removeAttribute(RICH_IMG_CROP_H);
    img.style.objectFit = '';
    img.style.objectPosition = '';
    img.classList.remove('nogy-img-cropped');
    return;
  }
  img.setAttribute(RICH_IMG_CROP_X, String(crop.x));
  img.setAttribute(RICH_IMG_CROP_Y, String(crop.y));
  img.setAttribute(RICH_IMG_CROP_W, String(crop.width));
  img.setAttribute(RICH_IMG_CROP_H, String(crop.height));
  img.style.objectFit = 'cover';
  img.style.objectPosition = cropToObjectPosition(crop);
  img.classList.add('nogy-img-cropped');
}
