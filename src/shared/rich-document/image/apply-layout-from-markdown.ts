import type { RichImageAlign, RichImageCrop } from '../types';
import {
  collectImageLayoutFromMarkdown,
  parseAttachmentIdFromSrc,
} from '../serializer/image-markdown-helpers';
import {
  applyCropStylesToElement,
  getPersistSrcFromElement,
  RICH_IMG_ALIGN_ATTR,
  RICH_IMG_ATTACHMENT_ID_ATTR,
  RICH_IMG_PERSIST_SRC_ATTR,
} from './collect-image-hints';
import { snapImageWidth } from './rich-image-layout';

export function resolveLiveEditorImage(
  root: HTMLElement | null,
  attachmentId: string
): HTMLImageElement | null {
  if (!root || !attachmentId) return null;
  const byAttr = root.querySelector<HTMLImageElement>(
    `.ProseMirror img[${RICH_IMG_ATTACHMENT_ID_ATTR}="${attachmentId}"]`
  );
  if (byAttr && !byAttr.classList.contains('ProseMirror-separator')) return byAttr;

  for (const img of root.querySelectorAll<HTMLImageElement>('.ProseMirror img')) {
    if (img.classList.contains('ProseMirror-separator')) continue;
    const id =
      img.getAttribute(RICH_IMG_ATTACHMENT_ID_ATTR) ||
      parseAttachmentIdFromSrc(getPersistSrcFromElement(img)) ||
      parseAttachmentIdFromSrc(img.getAttribute('src') || '');
    if (id === attachmentId) return img;
  }
  return null;
}

function normalizeSrcForMatch(src: string): string {
  const trimmed = src.trim();
  try {
    return new URL(trimmed).href;
  } catch {
    return trimmed;
  }
}

export function resolveLiveEditorImageBySrc(
  root: HTMLElement | null,
  srcUrl: string
): HTMLImageElement | null {
  if (!root || !srcUrl) return null;
  const target = normalizeSrcForMatch(srcUrl);
  for (const img of root.querySelectorAll<HTMLImageElement>('.ProseMirror img')) {
    if (img.classList.contains('ProseMirror-separator')) continue;
    const raw = img.getAttribute('src') || '';
    if (raw === srcUrl || normalizeSrcForMatch(raw) === target) return img;
  }
  return null;
}

function applyLayoutToImage(
  img: HTMLImageElement,
  layout: {
    persistSrc: string;
    width?: number;
    align?: RichImageAlign;
    crop?: RichImageCrop | null;
  }
): void {
  const attachmentId = parseAttachmentIdFromSrc(layout.persistSrc);
  img.setAttribute(RICH_IMG_PERSIST_SRC_ATTR, layout.persistSrc);
  if (attachmentId) {
    img.setAttribute(RICH_IMG_ATTACHMENT_ID_ATTR, attachmentId);
  }

  if (layout.width != null && layout.width > 0) {
    const w = snapImageWidth(layout.width);
    img.setAttribute('width', String(w));
    img.style.width = `${w}px`;
  }
  if (layout.align) {
    img.setAttribute(RICH_IMG_ALIGN_ATTR, layout.align);
    const figure = img.closest('figure');
    if (figure) {
      figure.className = `nogira-img-align-${layout.align}`;
    }
  }
  if (layout.crop !== undefined) {
    applyCropStylesToElement(img, layout.crop);
  }
}

/** Apply width/align/crop from canonical markdown onto live ProseMirror images (NG-517 P2.4). */
export function applyLayoutFromMarkdownToDom(root: HTMLElement | null, markdown: string): void {
  if (!root) return;
  for (const layout of collectImageLayoutFromMarkdown(markdown)) {
    const img = layout.attachmentId
      ? resolveLiveEditorImage(root, layout.attachmentId)
      : resolveLiveEditorImageBySrc(root, layout.persistSrc);
    if (!img) continue;
    applyLayoutToImage(img, layout);
  }
}
