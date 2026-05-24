import { ensureFigureBlockSpacing, promoteMarkdownImagesToFigureBlocks } from './image-markdown-helpers';
import { scrubEphemeralImageSrcInMarkdown } from './scrub-ephemeral-image-src';

/** NG-517 — LF, legacy class migration, figure spacing. */
export function normalizeRichMarkdown(input: string): string {
  let md = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = md.split('\n').map((line) => line.replace(/[ \t]+$/, ''));
  md = lines.join('\n');
  md = md.replace(/wiki-img-align-(left|center|right)/gi, 'nogira-img-align-$1');
  md = scrubEphemeralImageSrcInMarkdown(md);
  md = promoteMarkdownImagesToFigureBlocks(md);
  md = ensureFigureBlockSpacing(md);
  if (md.length > 0 && !md.endsWith('\n')) {
    md += '\n';
  }
  return md;
}
