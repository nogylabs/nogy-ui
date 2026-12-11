import type { RichImageAlign } from '../types';
import { normalizePersistSrc, toRelativeWikiAttachmentSrc } from './attachment-src-path';
import { formatCanonicalImageBlock } from './format-canonical-image-block';
import { RICH_IMAGE_DEFAULT_WIDTH } from '../image/rich-image-layout';

const WIKI_ATTACHMENT_SRC =
  /^\/api\/wiki\/attachments\/[0-9a-f-]{36}\/download(\?variant=(preview|original))?(&[_a-z]+=[^"&]*)?$/i;

const ACTIVITY_ATTACHMENT_SRC =
  /^\/api\/activities\/[0-9a-f-]{36}\/attachments\/[0-9a-f-]{36}\/download(\?[^"]*)?$/i;

function attachmentPathFromSrc(src: string): string {
  if (src.startsWith('http')) {
    try {
      const u = new URL(src);
      return `${u.pathname}${u.search}`;
    } catch {
      return src;
    }
  }
  return src;
}

export function parseActivityAttachmentIdsFromSrc(
  src: string,
): { activityId: string; attachmentId: string } | null {
  const path = attachmentPathFromSrc(src);
  const m =
    /^\/api\/activities\/([0-9a-f-]{36})\/attachments\/([0-9a-f-]{36})\/download/i.exec(path);
  return m ? { activityId: m[1], attachmentId: m[2] } : null;
}

export function parseAttachmentIdFromSrc(src: string): string | null {
  const path = attachmentPathFromSrc(src);
  const wiki = /^\/api\/wiki\/attachments\/([0-9a-f-]{36})\/download/i.exec(path);
  if (wiki?.[1]) return wiki[1];
  const activity = parseActivityAttachmentIdsFromSrc(path);
  return activity?.attachmentId ?? null;
}

export function isInternalAttachmentSrc(src: string | undefined): boolean {
  if (!src) return false;
  try {
    const path = attachmentPathFromSrc(src);
    return WIKI_ATTACHMENT_SRC.test(path) || ACTIVITY_ATTACHMENT_SRC.test(path);
  } catch {
    return WIKI_ATTACHMENT_SRC.test(src) || ACTIVITY_ATTACHMENT_SRC.test(src);
  }
}

/** https JPEG/PNG/WEBP only — NG-517 external policy. */
export function isAllowedExternalImageSrc(src: string): boolean {
  if (!src?.trim()) return false;
  try {
    const u = new URL(src.trim());
    if (u.protocol !== 'https:') return false;
    const p = u.pathname.toLowerCase();
    if (p.endsWith('.svg') || p.includes('.svg?')) return false;
    return true;
  } catch {
    return false;
  }
}

function escapeAttr(value: string): string {
  return value.replace(/"/g, '&quot;').replace(/</g, '');
}

export function parseAlignFromFragment(fragment: string): RichImageAlign {
  const m = /(?:nogy|nogira|wiki)-img-align-(left|center|right)/i.exec(fragment);
  if (!m) return 'center';
  return m[1].toLowerCase() as RichImageAlign;
}

function readWidthFromFragment(fragment: string): number | undefined {
  const m = /width="(\d+)"/i.exec(fragment);
  return m ? Number(m[1]) : undefined;
}

function readAltFromFragment(fragment: string, fallback?: string): string {
  const md = /!\[([^\]]*)\]/i.exec(fragment);
  if (md) return md[1] || fallback || 'image';
  const html = /alt="([^"]*)"/i.exec(fragment);
  if (html) return html[1] || fallback || 'image';
  return fallback?.trim() || 'image';
}

export function readCropFromFragment(fragment: string): import('../types').RichImageCrop | undefined {
  const x = /data-(?:nogy|nogira)-crop-x="([^"]+)"/i.exec(fragment);
  const y = /data-(?:nogy|nogira)-crop-y="([^"]+)"/i.exec(fragment);
  const w = /data-(?:nogy|nogira)-crop-width="([^"]+)"/i.exec(fragment);
  const h = /data-(?:nogy|nogira)-crop-height="([^"]+)"/i.exec(fragment);
  if (!x || !y || !w || !h) return undefined;
  return {
    x: Number(x[1]),
    y: Number(y[1]),
    width: Number(w[1]),
    height: Number(h[1]),
  };
}

export function buildCanonicalFigureFromFragment(
  persistSrc: string,
  patch: { width?: number; align?: RichImageAlign; crop?: import('../types').RichImageCrop | null },
  fragment: string,
  altFallback?: string
): string {
  const width = patch.width ?? readWidthFromFragment(fragment) ?? RICH_IMAGE_DEFAULT_WIDTH;
  const alt = readAltFromFragment(fragment, altFallback);
  const align = patch.align ?? parseAlignFromFragment(fragment);
  const crop = patch.crop !== undefined ? patch.crop : readCropFromFragment(fragment);
  return formatCanonicalImageBlock({ src: persistSrc, width, alt, align, crop });
}

const FIGURE_BLOCK_RE =
  /<figure\s+class="(?:nogy|nogira|wiki)-img-align-(?:left|center|right)"[^>]*>\s*<img\b[^>]*\/>\s*<\/figure>/gi;

export function ensureFigureBlockSpacing(markdown: string): string {
  let md = markdown;
  md = md.replace(/([^\n])\s*(<figure class="(?:nogy|nogira|wiki)-img-align-)/gi, '$1\n\n$2');
  md = md.replace(/(<\/figure>)\s*([^\n])/gi, '$1\n\n$2');
  return md;
}

function escapeMarkdownUrl(url: string): string {
  return url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function replaceMarkdownImageLinkWithFigureBlock(
  markdown: string,
  imageUrl: string,
  alt: string,
  width: number = RICH_IMAGE_DEFAULT_WIDTH,
  align: RichImageAlign = 'center'
): string {
  const persistUrl = imageUrl.startsWith('/api/') ? imageUrl : imageUrl;
  const block = formatCanonicalImageBlock({ src: persistUrl, width, alt, align });
  const editorCandidates = [imageUrl, persistUrl];
  for (const candidate of editorCandidates) {
    const escaped = escapeMarkdownUrl(candidate);
    const mdImageRe = new RegExp(`!\\[[^\\]]*\\]\\(${escaped}\\)`, 'i');
    if (mdImageRe.test(markdown)) {
      return ensureFigureBlockSpacing(markdown.replace(mdImageRe, block));
    }
  }

  const byFigure = findFigureWrappedImg(markdown, (fragment) =>
    persistSrcMatches(extractSrcFromFragment(fragment), persistUrl)
  );
  if (byFigure) {
    return ensureFigureBlockSpacing(
      replaceMarkdownSpan(markdown, byFigure.index, byFigure.length, block)
    );
  }

  const byBare = findHtmlImgTag(markdown, (tag) =>
    persistSrcMatches(extractSrcFromFragment(tag), persistUrl)
  );
  if (byBare) {
    return ensureFigureBlockSpacing(
      replaceMarkdownSpan(markdown, byBare.index, byBare.length, block)
    );
  }

  return ensureFigureBlockSpacing(`${markdown.trimEnd()}${block}`);
}

function extractSrcFromFragment(fragment: string): string {
  return /src="([^"]+)"/i.exec(fragment)?.[1]?.trim() ?? '';
}

export function persistSrcMatches(urlInMarkdown: string, targetPersistSrc: string): boolean {
  if (!urlInMarkdown?.trim() || !targetPersistSrc?.trim()) return false;
  return normalizePersistSrc(urlInMarkdown) === normalizePersistSrc(targetPersistSrc);
}

export function promoteMarkdownImagesToFigureBlocks(markdown: string): string {
  const re = /!\[([^\]]*)\]\(([^)]+)\)/g;
  let md = markdown;
  md = md.replace(re, (match, alt, url: string) => {
    const trimmed = url.trim();
    if (!isInternalAttachmentSrc(trimmed) && !isAllowedExternalImageSrc(trimmed)) {
      return match;
    }
    return formatCanonicalImageBlock({
      src: trimmed,
      width: RICH_IMAGE_DEFAULT_WIDTH,
      alt: alt || 'image',
      align: 'center',
    });
  });
  return ensureFigureBlockSpacing(md);
}

/** Promote bare allowed `<img>` tags to canonical figures (NG-517 Phase 3). */
export function promoteBareAllowedImgToFigureBlocks(markdown: string): string {
  let md = markdown;
  const imgRe = /<img\b[^>]*\/?>/gi;
  const replacements: { index: number; length: number; block: string }[] = [];
  let m: RegExpExecArray | null;

  while ((m = imgRe.exec(md)) !== null) {
    const tag = m[0];
    const index = m.index;
    const before = md.slice(Math.max(0, index - 120), index);
    if (/<figure\b/i.test(before)) continue;

    const persistSrc = extractSrcFromFragment(tag);
    if (!persistSrc) continue;
    if (!isInternalAttachmentSrc(persistSrc) && !isAllowedExternalImageSrc(persistSrc)) continue;

    const block = buildCanonicalFigureFromFragment(
      normalizePersistSrc(persistSrc),
      {
        width: readWidthFromFragment(tag) ?? RICH_IMAGE_DEFAULT_WIDTH,
        align: parseAlignFromFragment(tag),
      },
      tag
    );
    replacements.push({ index, length: tag.length, block });
  }

  if (replacements.length === 0) return ensureFigureBlockSpacing(md);

  replacements.sort((a, b) => b.index - a.index);
  for (const r of replacements) {
    md = replaceMarkdownSpan(md, r.index, r.length, r.block);
  }
  return ensureFigureBlockSpacing(md);
}

function replaceMarkdownSpan(markdown: string, start: number, length: number, replacement: string): string {
  return markdown.slice(0, start) + replacement + markdown.slice(start + length);
}

function findHtmlImgTag(
  markdown: string,
  predicate: (tag: string) => boolean
): { index: number; length: number; tag: string } | null {
  const re = /<img\b[^>]*\/?>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(markdown)) !== null) {
    const tag = m[0];
    if (predicate(tag)) {
      return { index: m.index, length: tag.length, tag };
    }
  }
  return null;
}

function findFigureWrappedImg(
  markdown: string,
  predicate: (fragment: string) => boolean
): { index: number; length: number; fragment: string } | null {
  const figureRe =
    /<figure\s+class="(?:nogy|nogira|wiki)-img-align-(?:left|center|right)"[^>]*>\s*<img\b[^>]*\/?>\s*<\/figure>/gi;
  let m: RegExpExecArray | null;
  while ((m = figureRe.exec(markdown)) !== null) {
    if (predicate(m[0])) {
      return { index: m.index, length: m[0].length, fragment: m[0] };
    }
  }
  const bare = findHtmlImgTag(markdown, predicate);
  if (!bare) return null;
  return { index: bare.index, length: bare.length, fragment: bare.tag };
}

function findMarkdownImageLink(
  markdown: string,
  urlPredicate: (url: string) => boolean,
  altEquals?: string
): { index: number; length: number; fragment: string } | null {
  const re = /!\[([^\]]*)\]\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(markdown)) !== null) {
    const url = m[2].trim();
    if (altEquals != null && m[1] !== altEquals) continue;
    if (urlPredicate(url)) {
      return { index: m.index, length: m[0].length, fragment: m[0] };
    }
  }
  return null;
}

export function patchMarkdownImageByAttachmentId(
  markdown: string,
  attachmentId: string,
  patch: {
    width?: number;
    align?: RichImageAlign;
    crop?: import('../types').RichImageCrop | null;
  },
  hints: { persistSrc?: string; alt?: string } = {}
): string {
  if (!attachmentId) return markdown;

  const persistSrc = hints.persistSrc?.trim()
    ? normalizePersistSrc(hints.persistSrc, attachmentId)
    : toRelativeWikiAttachmentSrc(
        `/api/wiki/attachments/${attachmentId}/download?variant=preview`,
        attachmentId,
      );

  const byFigure = findFigureWrappedImg(markdown, (tag) => tag.includes(attachmentId));
  if (byFigure) {
    const replacement = buildCanonicalFigureFromFragment(persistSrc, patch, byFigure.fragment, hints.alt);
    return replaceMarkdownSpan(markdown, byFigure.index, byFigure.length, replacement);
  }

  const byMd = findMarkdownImageLink(
    markdown,
    (url) =>
      url.includes(attachmentId) ||
      (isInternalAttachmentSrc(url) && parseAttachmentIdFromSrc(url) === attachmentId)
  );
  if (byMd) {
    const replacement = buildCanonicalFigureFromFragment(persistSrc, patch, byMd.fragment, hints.alt);
    return replaceMarkdownSpan(markdown, byMd.index, byMd.length, replacement);
  }

  if (hints.alt) {
    const byBlobMd = findMarkdownImageLink(markdown, (url) => url.startsWith('blob:'), hints.alt);
    if (byBlobMd) {
      const replacement = buildCanonicalFigureFromFragment(persistSrc, patch, byBlobMd.fragment, hints.alt);
      return replaceMarkdownSpan(markdown, byBlobMd.index, byBlobMd.length, replacement);
    }
    const byBlobHtml = findFigureWrappedImg(markdown, (tag) =>
      /src="blob:/i.test(tag) && /alt="([^"]*)"/i.exec(tag)?.[1] === hints.alt
    );
    if (byBlobHtml) {
      const replacement = buildCanonicalFigureFromFragment(
        persistSrc,
        patch,
        byBlobHtml.fragment,
        hints.alt
      );
      return replaceMarkdownSpan(markdown, byBlobHtml.index, byBlobHtml.length, replacement);
    }
    const byBareBlobHtml = findHtmlImgTag(markdown, (tag) => {
      if (!/src="blob:/i.test(tag)) return false;
      if (!hints.alt) return true;
      return /alt="([^"]*)"/i.exec(tag)?.[1] === hints.alt;
    });
    if (byBareBlobHtml) {
      const replacement = buildCanonicalFigureFromFragment(
        persistSrc,
        patch,
        byBareBlobHtml.tag,
        hints.alt
      );
      return replaceMarkdownSpan(
        markdown,
        byBareBlobHtml.index,
        byBareBlobHtml.length,
        replacement
      );
    }
  }

  return markdown;
}

/** Patch layout by canonical `persistSrc` — attachments and external https (NG-517 Phase 3). */
export function patchMarkdownImageByPersistSrc(
  markdown: string,
  persistSrc: string,
  patch: {
    width?: number;
    align?: RichImageAlign;
    crop?: import('../types').RichImageCrop | null;
  },
  hints: { alt?: string; attachmentId?: string } = {}
): string {
  const normalized = normalizePersistSrc(persistSrc, hints.attachmentId);
  if (!normalized) return markdown;

  const attachmentId = hints.attachmentId ?? parseAttachmentIdFromSrc(normalized) ?? undefined;
  if (attachmentId) {
    const byId = patchMarkdownImageByAttachmentId(markdown, attachmentId, patch, {
      persistSrc: normalized,
      alt: hints.alt,
    });
    if (byId !== markdown) return byId;
  }

  const matchesSrc = (urlOrFragment: string) => persistSrcMatches(urlOrFragment, normalized);

  const byFigure = findFigureWrappedImg(markdown, (fragment) =>
    matchesSrc(extractSrcFromFragment(fragment))
  );
  if (byFigure) {
    const replacement = buildCanonicalFigureFromFragment(normalized, patch, byFigure.fragment, hints.alt);
    return replaceMarkdownSpan(markdown, byFigure.index, byFigure.length, replacement);
  }

  const byMd = findMarkdownImageLink(markdown, (url) => matchesSrc(url), hints.alt);
  if (byMd) {
    const replacement = buildCanonicalFigureFromFragment(normalized, patch, byMd.fragment, hints.alt);
    return replaceMarkdownSpan(markdown, byMd.index, byMd.length, replacement);
  }

  const byBare = findHtmlImgTag(markdown, (tag) => matchesSrc(extractSrcFromFragment(tag)));
  if (byBare) {
    const replacement = buildCanonicalFigureFromFragment(normalized, patch, byBare.tag, hints.alt);
    return replaceMarkdownSpan(markdown, byBare.index, byBare.length, replacement);
  }

  if (hints.alt) {
    const byBlobMd = findMarkdownImageLink(markdown, (url) => url.startsWith('blob:'), hints.alt);
    if (byBlobMd) {
      const replacement = buildCanonicalFigureFromFragment(normalized, patch, byBlobMd.fragment, hints.alt);
      return replaceMarkdownSpan(markdown, byBlobMd.index, byBlobMd.length, replacement);
    }
    const byBlobHtml = findFigureWrappedImg(markdown, (tag) =>
      /src="blob:/i.test(tag) && /alt="([^"]*)"/i.exec(tag)?.[1] === hints.alt
    );
    if (byBlobHtml) {
      const replacement = buildCanonicalFigureFromFragment(
        normalized,
        patch,
        byBlobHtml.fragment,
        hints.alt
      );
      return replaceMarkdownSpan(markdown, byBlobHtml.index, byBlobHtml.length, replacement);
    }
    const byBareBlobHtml = findHtmlImgTag(markdown, (tag) => {
      if (!/src="blob:/i.test(tag)) return false;
      return /alt="([^"]*)"/i.exec(tag)?.[1] === hints.alt;
    });
    if (byBareBlobHtml) {
      const replacement = buildCanonicalFigureFromFragment(
        normalized,
        patch,
        byBareBlobHtml.tag,
        hints.alt
      );
      return replaceMarkdownSpan(
        markdown,
        byBareBlobHtml.index,
        byBareBlobHtml.length,
        replacement
      );
    }
  }

  return markdown;
}

export type RichImageLayoutFromMarkdown = {
  attachmentId: string | null;
  persistSrc: string;
  width?: number;
  align?: RichImageAlign;
  crop?: import('../types').RichImageCrop | null;
  alt?: string;
};

function layoutDedupeKey(persistSrc: string, attachmentId: string | null): string {
  return attachmentId ?? persistSrc;
}

function pushLayoutFromFragment(
  layouts: RichImageLayoutFromMarkdown[],
  seen: Set<string>,
  fragment: string,
  persistSrc: string
): void {
  const attachmentId = parseAttachmentIdFromSrc(persistSrc);
  const isExternal = !attachmentId && isAllowedExternalImageSrc(persistSrc);
  if (!attachmentId && !isExternal) return;
  const key = layoutDedupeKey(persistSrc, attachmentId);
  if (seen.has(key)) return;
  seen.add(key);
  layouts.push({
    attachmentId,
    persistSrc,
    width: readWidthFromFragment(fragment),
    align: parseAlignFromFragment(fragment),
    crop: readCropFromFragment(fragment) ?? null,
    alt: readAltFromFragment(fragment),
  });
}

/** Parse canonical figure/img blocks for markdown → DOM layout bootstrap (NG-517 P2.4). */
export function collectImageLayoutFromMarkdown(markdown: string): RichImageLayoutFromMarkdown[] {
  const layouts: RichImageLayoutFromMarkdown[] = [];
  const seen = new Set<string>();

  const figureRe =
    /<figure\s+class="(?:nogy|nogira|wiki)-img-align-(?:left|center|right)"[^>]*>\s*<img\b[^>]*\/?>\s*<\/figure>/gi;
  let m: RegExpExecArray | null;
  while ((m = figureRe.exec(markdown)) !== null) {
    const fragment = m[0];
    const srcMatch = /src="([^"]+)"/i.exec(fragment);
    const persistSrc = srcMatch?.[1]?.trim();
    if (!persistSrc) continue;
    pushLayoutFromFragment(layouts, seen, fragment, persistSrc);
  }

  const imgRe = /<img\b[^>]*\/?>/gi;
  while ((m = imgRe.exec(markdown)) !== null) {
    const tag = m[0];
    if (/<figure/i.test(markdown.slice(Math.max(0, m.index - 80), m.index))) continue;
    const srcMatch = /src="([^"]+)"/i.exec(tag);
    const persistSrc = srcMatch?.[1]?.trim();
    if (!persistSrc) continue;
    if (!isInternalAttachmentSrc(persistSrc) && !isAllowedExternalImageSrc(persistSrc)) continue;
    pushLayoutFromFragment(layouts, seen, tag, persistSrc);
  }

  return layouts;
}
