import {
  selectionEndOffset,
  selectionStartOffset,
  type RichDocumentEditorSelection,
} from '../editor/editor-selection-offset';

export type { RichDocumentEditorSelection };

/** Insert inline mention HTML at cursor; strips trailing `/command` fragment before caret. */
export function insertMentionInlineAtSelection(
  markdown: string,
  selection: RichDocumentEditorSelection,
  inlineHtml: string,
): string {
  const start = selectionStartOffset(markdown, selection);
  const end = selectionEndOffset(markdown, selection);
  let before = markdown.slice(0, start);
  const after = markdown.slice(Math.max(start, end));
  before = before.replace(/\/[a-z]*$/i, '');
  return `${before}${inlineHtml.trim()}${after}`;
}

/** Toast WYSIWYG + React hydration / raw HTML anchors corrupt canonical tokens. */
export function isCorruptedEditorMarkdown(md: string): boolean {
  return (
    md.includes('nogira-inline-activity-ref-icon') ||
    md.includes('role="button"') ||
    md.includes('lucide lucide-') ||
    md.includes('<<a href=') ||
    /<a\s+[^>]*href="[^"]*\n/.test(md) ||
    (/\bngm=1\b/.test(md) && /\/activities\//.test(md) && !/\{\{nogira-mention:activity:/.test(md))
  );
}
