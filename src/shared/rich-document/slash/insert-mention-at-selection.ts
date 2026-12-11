import {
  markdownSelectionEndOffset,
  markdownSelectionStartOffset,
  type RichDocumentEditorSelection,
  type ToastEditorSelectionBridge,
} from '../editor/editor-selection-offset';
import { isToastTabChromeMarkdown } from '../editor/toast-tab-chrome';
import { MENTION_PREFIX_GROUP } from '../mentions/mention-token-prefix';

export type { RichDocumentEditorSelection };

function isMentionBoundary(ch: string | undefined): boolean {
  if (ch == null || ch === '') return true;
  return /[\s\n([{"'`]/.test(ch);
}

/** Remove `@filter` / `#filter` immediately before the selection start. */
export function stripMentionTriggerBeforeSelection(
  markdown: string,
  selection: RichDocumentEditorSelection,
  bridge?: ToastEditorSelectionBridge | null,
): { markdown: string; removed: number } {
  const start = markdownSelectionStartOffset(markdown, selection, bridge);
  const end = markdownSelectionEndOffset(markdown, selection, bridge);
  const before = markdown.slice(0, start);
  const after = markdown.slice(Math.max(start, end));
  const match = before.match(/([@#])([^\s@#{}]*)$/);
  if (!match || match.index == null) return { markdown, removed: 0 };
  const prev = match.index === 0 ? undefined : before[match.index - 1];
  if (!isMentionBoundary(prev)) return { markdown, removed: 0 };
  const stripped = before.slice(0, match.index);
  const removed = before.length - stripped.length;
  return { markdown: `${stripped}${after}`, removed };
}

/** Remove `/`, `/t`, `/toc`, … immediately before the selection start. */
export function stripSlashCommandBeforeSelection(
  markdown: string,
  selection: RichDocumentEditorSelection,
  bridge?: ToastEditorSelectionBridge | null,
): { markdown: string; removed: number } {
  const start = markdownSelectionStartOffset(markdown, selection, bridge);
  const end = markdownSelectionEndOffset(markdown, selection, bridge);
  const before = markdown.slice(0, start);
  const after = markdown.slice(Math.max(start, end));
  const direct = before.match(/\/([a-z][a-z-]*)?$/i);
  const loose = direct ? null : before.match(/\/([a-z][a-z-]*)?\s*$/i);
  const match = direct ?? loose;
  if (!match || match.index == null) return { markdown, removed: 0 };
  const stripped = before.slice(0, match.index);
  const removed = before.length - stripped.length;
  return { markdown: `${stripped}${after}`, removed };
}

/** Insert inline mention token at cursor; strips `@`/`#` trigger or trailing `/command`. */
export function insertMentionInlineAtSelection(
  markdown: string,
  selection: RichDocumentEditorSelection,
  inlineHtml: string,
  bridge?: ToastEditorSelectionBridge | null,
): string {
  const start = markdownSelectionStartOffset(markdown, selection, bridge);
  const mentionStrip = stripMentionTriggerBeforeSelection(markdown, selection, bridge);
  if (mentionStrip.removed > 0) {
    const insertAt = start - mentionStrip.removed;
    return `${mentionStrip.markdown.slice(0, insertAt)}${inlineHtml.trim()}${mentionStrip.markdown.slice(insertAt)}`;
  }

  const { markdown: stripped, removed } = stripSlashCommandBeforeSelection(
    markdown,
    selection,
    bridge,
  );
  const insertAt = start - removed;
  if (removed === 0) {
    const fallback = markdown.match(/\/([a-z][a-z-]*)?\s*$/i);
    if (fallback?.index != null && markdown.length - fallback.index <= 120) {
      return `${markdown.slice(0, fallback.index)}${inlineHtml.trim()}${markdown.slice(
        fallback.index + fallback[0].length,
      )}`;
    }
  }
  return `${stripped.slice(0, insertAt)}${inlineHtml.trim()}${stripped.slice(insertAt)}`;
}

/** Toast WYSIWYG + React hydration / raw HTML anchors corrupt canonical tokens. */
export function isCorruptedEditorMarkdown(md: string): boolean {
  return (
    isToastTabChromeMarkdown(md) ||
    md.includes('nogira-inline-activity-ref-icon') ||
    md.includes('role="button"') ||
    md.includes('lucide lucide-') ||
    md.includes('<<a href=') ||
    /<a\s+[^>]*href="[^"]*\n/.test(md) ||
    (/\bngm=1\b/.test(md) &&
      /\/activities\//.test(md) &&
      !new RegExp(`\\{\\{${MENTION_PREFIX_GROUP}:activity:`).test(md))
  );
}
