import type { RichDocumentImageHint } from '../types';
import { collectImageHintsFromEditorRoot } from '../image/collect-image-hints';
import {
  patchMarkdownImageByPersistSrc,
  promoteBareAllowedImgToFigureBlocks,
} from './image-markdown-helpers';
import { normalizeAttachmentUrlsInMarkdown } from './attachment-src-path';
import { normalizeRichMarkdown } from './normalize-rich-markdown';
import { normalizeActivityMentionSpansInMarkdown } from '../mentions/mention-markdown';
import {
  markdownContainsEphemeralImageSrc,
  scrubEphemeralImageSrcInMarkdown,
} from './scrub-ephemeral-image-src';

/**
 * NG-517 — sole canonical save path.
 * Toast/raw markdown + optional DOM hints → persisted document string.
 */
export function serializeRichDocument(
  rawMarkdown: string,
  editorRoot: HTMLElement | null,
  extraHints?: RichDocumentImageHint[]
): string {
  let md = rawMarkdown;
  const hints = [
    ...collectImageHintsFromEditorRoot(editorRoot),
    ...(extraHints ?? []),
  ];

  for (const hint of hints) {
    if (!hint.persistSrc?.trim()) continue;
    const patched = patchMarkdownImageByPersistSrc(
      md,
      hint.persistSrc,
      {
        width: hint.width,
        align: hint.align,
        crop: hint.crop,
      },
      {
        alt: hint.alt,
        attachmentId: hint.attachmentId,
      }
    );
    if (patched !== md) md = patched;
  }

  md = scrubEphemeralImageSrcInMarkdown(md);

  if (markdownContainsEphemeralImageSrc(md)) {
    for (const hint of hints) {
      if (!hint.persistSrc?.trim()) continue;
      const patched = patchMarkdownImageByPersistSrc(
        md,
        hint.persistSrc,
        {
          width: hint.width,
          align: hint.align,
          crop: hint.crop,
        },
        {
          alt: hint.alt,
          attachmentId: hint.attachmentId,
        }
      );
      if (patched !== md) md = patched;
    }
    md = scrubEphemeralImageSrcInMarkdown(md);
  }

  md = promoteBareAllowedImgToFigureBlocks(md);
  md = normalizeAttachmentUrlsInMarkdown(md);
  md = normalizeActivityMentionSpansInMarkdown(md);

  return normalizeRichMarkdown(md);
}
