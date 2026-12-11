/** NG-517 — wiki-facing re-exports; logic lives in shared/rich-document. */
import type { RichImageAlign, RichImageCrop } from '../../../shared/rich-document/types';
import { RICH_IMAGE_DEFAULT_WIDTH } from '../../../shared/rich-document/image/rich-image-layout';
import {
  formatCanonicalImageBlock,
} from '../../../shared/rich-document/serializer/format-canonical-image-block';
import {
  isAllowedExternalImageSrc,
  isInternalAttachmentSrc,
  parseAttachmentIdFromSrc,
  patchMarkdownImageByAttachmentId,
  patchMarkdownImageByPersistSrc,
  promoteBareAllowedImgToFigureBlocks,
  promoteMarkdownImagesToFigureBlocks,
  replaceMarkdownImageLinkWithFigureBlock,
  ensureFigureBlockSpacing,
} from '../../../shared/rich-document/serializer/image-markdown-helpers';

export const WIKI_IMAGE_INSERT_WIDTH = RICH_IMAGE_DEFAULT_WIDTH;
export type WikiImageAlign = RichImageAlign;
export type WikiImageCrop = RichImageCrop;

export { parseAttachmentIdFromSrc as parseWikiAttachmentIdFromSrc };
export { isInternalAttachmentSrc as isInternalWikiAttachmentSrcForPatch };
export { isAllowedExternalImageSrc };
export {
  patchMarkdownImageByAttachmentId,
  patchMarkdownImageByPersistSrc,
  promoteBareAllowedImgToFigureBlocks,
  replaceMarkdownImageLinkWithFigureBlock,
  promoteMarkdownImagesToFigureBlocks,
};

const apiBase = () =>
  ((typeof window !== 'undefined' && (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_
    ?.REACT_APP_API_BASE_URL) ||
    '') as string;

export function toWikiStoredImageSrc(imageUrl: string): string {
  const trimmed = imageUrl.trim();
  if (trimmed.startsWith('/api/wiki/attachments/')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.pathname.startsWith('/api/wiki/attachments/')) {
      return `${u.pathname}${u.search}`;
    }
  } catch {
    /* not a URL */
  }
  return trimmed;
}

export function toWikiEditorImageUrl(imageUrl: string): string {
  const trimmed = imageUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = apiBase().replace(/\/$/, '');
  return `${base}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

export function wrapImageHtml(innerImg: string, align: WikiImageAlign = 'center'): string {
  return buildWikiImageBlockMarkup(innerImg, align);
}

export function buildWikiExternalImageMarkup(
  url: string,
  alt: string,
  width: number = WIKI_IMAGE_INSERT_WIDTH,
  align: WikiImageAlign = 'center'
): string {
  return formatCanonicalImageBlock({
    src: url.trim(),
    width,
    alt,
    align,
  });
}

export function buildWikiImageBlockMarkup(innerImgHtml: string, align: WikiImageAlign = 'center'): string {
  const srcMatch = /src="([^"]+)"/i.exec(innerImgHtml);
  const widthMatch = /width="(\d+)"/i.exec(innerImgHtml);
  const altMatch = /alt="([^"]*)"/i.exec(innerImgHtml);
  if (!srcMatch) return innerImgHtml;
  return formatCanonicalImageBlock({
    src: srcMatch[1],
    width: widthMatch ? Number(widthMatch[1]) : WIKI_IMAGE_INSERT_WIDTH,
    alt: altMatch?.[1] ?? 'image',
    align,
  });
}

export type WikiImagePatchHints = {
  persistSrc?: string;
  alt?: string;
};

export function patchMarkdownImageBySrc(
  markdown: string,
  srcHint: string,
  patch: { width?: number; align?: WikiImageAlign; crop?: WikiImageCrop | null },
  hints: WikiImagePatchHints = {}
): string {
  const persistSrc = hints.persistSrc ?? toWikiStoredImageSrc(srcHint);
  const attachmentId = parseAttachmentIdFromSrc(persistSrc) ?? undefined;
  return patchMarkdownImageByPersistSrc(markdown, persistSrc, patch, {
    alt: hints.alt,
    attachmentId,
  });
}

export function parseAlignFromFigureHtml(html: string): WikiImageAlign {
  const m = /(?:nogy|nogira|wiki)-img-align-(left|center|right)/i.exec(html);
  if (!m) return 'center';
  return m[1].toLowerCase() as WikiImageAlign;
}

export function ensureWikiImageBlockSpacing(markdown: string): string {
  return ensureFigureBlockSpacing(markdown);
}

export function normalizeWikiImageMarkdown(markdown: string): string {
  return promoteBareAllowedImgToFigureBlocks(
    promoteMarkdownImagesToFigureBlocks(ensureFigureBlockSpacing(markdown))
  );
}
