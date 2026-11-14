import { ensureFigureBlockSpacing, promoteMarkdownImagesToFigureBlocks } from './image-markdown-helpers';
import { scrubEphemeralImageSrcInMarkdown } from './scrub-ephemeral-image-src';

/**
 * NG-773-P6 — figure spacing / image promote must not rewrite HTML embedded inside
 * `{{layout}}` JSON column payloads (that inserts raw newlines and breaks JSON.parse).
 */
const LAYOUT_MACRO_RE = /\{\{layout\b([^}]*)\}\}([\s\S]*?)\{\{\/layout\}\}/gi;

export function protectLayoutMacros(markdown: string): {
  markdown: string;
  layouts: string[];
} {
  const layouts: string[] = [];
  const next = markdown.replace(LAYOUT_MACRO_RE, (full) => {
    const index = layouts.length;
    layouts.push(full);
    // Keep surrounding whitespace unchanged so normalize stays idempotent.
    return `%%NOGIRA_LAYOUT_PLACEHOLDER_${index}%%`;
  });
  return { markdown: next, layouts };
}

export function restoreLayoutMacros(markdown: string, layouts: string[]): string {
  let md = markdown;
  for (let i = 0; i < layouts.length; i += 1) {
    const token = `%%NOGIRA_LAYOUT_PLACEHOLDER_${i}%%`;
    md = md.split(token).join(layouts[i]);
  }
  return md;
}

/** NG-517 — LF, legacy class migration, figure spacing. NG-773-P6 layout-safe. */
export function normalizeRichMarkdown(input: string): string {
  let md = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const protectedLayouts = protectLayoutMacros(md);
  md = protectedLayouts.markdown;
  const lines = md.split('\n').map((line) => line.replace(/[ \t]+$/, ''));
  md = lines.join('\n');
  md = md.replace(/wiki-img-align-(left|center|right)/gi, 'nogira-img-align-$1');
  md = scrubEphemeralImageSrcInMarkdown(md);
  md = promoteMarkdownImagesToFigureBlocks(md);
  md = ensureFigureBlockSpacing(md);
  md = restoreLayoutMacros(md, protectedLayouts.layouts);
  if (md.length > 0 && !md.endsWith('\n')) {
    md += '\n';
  }
  return md;
}
