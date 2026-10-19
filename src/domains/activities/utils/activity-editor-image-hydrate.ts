import { fetchActivityAttachmentPreviewBlob } from '../attachments/activity-attachments-api';
import {
  isInternalActivityAttachmentSrc,
  parseActivityAttachmentIdFromSrc,
  parseActivityIdFromAttachmentSrc,
} from './activity-insert-markup';
import {
  isAllowedExternalImageSrc,
  toActivityStoredImageSrc,
  type ActivityImageAlign,
  type ActivityImageCrop,
} from './activity-image-markdown';
import { serializeRichDocument } from '../../../shared/rich-document/serializer/rich-document-serializer';
import {
  applyCropStylesToElement,
  parseAlignFromElement,
  parseCropFromElement,
  RICH_IMG_ALIGN_ATTR,
  RICH_IMG_ATTACHMENT_ID_ATTR,
  RICH_IMG_PERSIST_SRC_ATTR,
} from '../../../shared/rich-document/image/collect-image-hints';
import {
  applyLayoutFromMarkdownToDom,
  resolveLiveEditorImage,
} from '../../../shared/rich-document/image/apply-layout-from-markdown';

const ACTIVITY_BLOB_ATTR = 'data-activity-blob-url';

export function createActivityEditorImageHydrate(activityId: string) {
  async function hydrateImageElement(img: HTMLImageElement): Promise<void> {
    if (img.classList.contains('ProseMirror-separator')) return;

    const rawSrc = img.getAttribute('src') || '';
    const attachmentId =
      img.getAttribute(RICH_IMG_ATTACHMENT_ID_ATTR) || parseActivityAttachmentIdFromSrc(rawSrc);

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

    const srcActivityId = parseActivityIdFromAttachmentSrc(rawSrc) || activityId;
    const persistSrc = toActivityStoredImageSrc(
      srcActivityId,
      rawSrc.startsWith('blob:')
        ? `/api/activities/${srcActivityId}/attachments/${attachmentId}/download`
        : rawSrc,
    );

    if (!isInternalActivityAttachmentSrc(persistSrc)) {
      return;
    }

    img.setAttribute(RICH_IMG_ATTACHMENT_ID_ATTR, attachmentId);
    img.setAttribute(RICH_IMG_PERSIST_SRC_ATTR, persistSrc);

    const fromFigure = parseAlignFromElement(img);
    if (fromFigure) img.setAttribute(RICH_IMG_ALIGN_ATTR, fromFigure);
    const crop = parseCropFromElement(img);
    if (crop) applyCropStylesToElement(img, crop);

    const widthAttr = img.getAttribute('width');
    if (widthAttr && !img.style.width) {
      const n = Number(widthAttr);
      if (Number.isFinite(n) && n > 0) img.style.width = `${n}px`;
    }

    const existingBlob = img.getAttribute(ACTIVITY_BLOB_ATTR);
    if (existingBlob && img.src === existingBlob) {
      return;
    }

    try {
      const blob = await fetchActivityAttachmentPreviewBlob(srcActivityId, attachmentId);
      if (existingBlob) URL.revokeObjectURL(existingBlob);
      const blobUrl = URL.createObjectURL(blob);
      img.setAttribute(ACTIVITY_BLOB_ATTR, blobUrl);
      img.src = blobUrl;
    } catch {
      /* keep broken icon */
    }
  }

  return {
    async hydrateEditorImages(root: HTMLElement | null) {
      if (!root) return;
      const imgs = root.querySelectorAll<HTMLImageElement>('.ProseMirror img');
      await Promise.all(Array.from(imgs).map((img) => hydrateImageElement(img)));
    },
    mergeEditorImageStateIntoMarkdown(root: HTMLElement | null, markdown: string) {
      return serializeRichDocument(markdown, root);
    },
    applyLayoutFromMarkdownToDom,
    resolveLiveEditorImage,
    revokeEditorImageBlobs(root: HTMLElement | null) {
      if (!root) return;
      root.querySelectorAll<HTMLImageElement>(`img[${ACTIVITY_BLOB_ATTR}]`).forEach((img) => {
        const blob = img.getAttribute(ACTIVITY_BLOB_ATTR);
        if (blob) {
          URL.revokeObjectURL(blob);
          img.removeAttribute(ACTIVITY_BLOB_ATTR);
        }
      });
    },
    setImageAlignOnElement(img: HTMLImageElement, align: ActivityImageAlign) {
      img.setAttribute(RICH_IMG_ALIGN_ATTR, align);
      const figure = img.closest('figure');
      if (figure) {
        figure.className = `nogira-img-align-${align}`;
      }
    },
    setImageCropOnElement(img: HTMLImageElement, crop: ActivityImageCrop | null) {
      applyCropStylesToElement(img, crop);
    },
  };
}
