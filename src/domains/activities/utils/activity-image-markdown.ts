import type { RichImageAlign, RichImageCrop } from '../../../shared/rich-document/types';
import { RICH_IMAGE_DEFAULT_WIDTH } from '../../../shared/rich-document/image/rich-image-layout';
import { toRelativeActivityAttachmentSrc } from '../../../shared/rich-document/serializer/attachment-src-path';
import { formatCanonicalImageBlock } from '../../../shared/rich-document/serializer/format-canonical-image-block';
import {
  isAllowedExternalImageSrc,
  patchMarkdownImageByAttachmentId,
  patchMarkdownImageByPersistSrc,
  promoteBareAllowedImgToFigureBlocks,
  replaceMarkdownImageLinkWithFigureBlock,
} from '../../../shared/rich-document/serializer/image-markdown-helpers';
import { parseActivityAttachmentIdFromSrc } from './activity-insert-markup';

export const ACTIVITY_IMAGE_INSERT_WIDTH = RICH_IMAGE_DEFAULT_WIDTH;
export type ActivityImageAlign = RichImageAlign;
export type ActivityImageCrop = RichImageCrop;

export {
  isAllowedExternalImageSrc,
  patchMarkdownImageByAttachmentId,
  patchMarkdownImageByPersistSrc,
  promoteBareAllowedImgToFigureBlocks,
  replaceMarkdownImageLinkWithFigureBlock,
};

export { parseActivityAttachmentIdFromSrc };

const apiBase = () =>
  ((typeof window !== 'undefined' && (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_
    ?.REACT_APP_API_BASE_URL) ||
    '') as string;

export function toActivityStoredImageSrc(activityId: string, imageUrl: string): string {
  const trimmed = imageUrl.trim();
  const id = parseActivityAttachmentIdFromSrc(trimmed);
  if (id) return toRelativeActivityAttachmentSrc(activityId, id);
  try {
    const u = new URL(trimmed);
    if (u.pathname.startsWith('/api/activities/')) {
      return `${u.pathname}${u.search}`;
    }
  } catch {
    /* not a URL */
  }
  if (trimmed.startsWith('/api/activities/')) return trimmed;
  return trimmed;
}

export function toActivityEditorImageUrl(imageUrl: string): string {
  const trimmed = imageUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = apiBase().replace(/\/$/, '');
  return `${base}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

export function buildActivityExternalImageMarkup(
  url: string,
  alt: string,
  width: number = ACTIVITY_IMAGE_INSERT_WIDTH,
  align: ActivityImageAlign = 'center',
): string {
  return formatCanonicalImageBlock({
    src: url.trim(),
    width,
    alt,
    align,
  });
}

export function activityPersistSrcForAttachment(
  activityId: string,
  attachmentId: string,
): string {
  return toRelativeActivityAttachmentSrc(activityId, attachmentId);
}
