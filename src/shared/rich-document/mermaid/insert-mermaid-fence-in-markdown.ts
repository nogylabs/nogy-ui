import { buildMermaidFence } from './mermaid-validation';

import {
  markdownSelectionEndOffset,
  markdownSelectionStartOffset,
  type RichDocumentEditorSelection,
  type ToastEditorSelectionBridge,
} from '../editor/editor-selection-offset';

/** Toast UI `getSelection()` — flat offsets or 1-based line/col pairs. */
export type { RichDocumentEditorSelection } from '../editor/editor-selection-offset';

function padNewlines(before: string, after: string): { lead: string; trail: string } {
  let lead = '';
  if (before.length > 0) {
    if (before.endsWith('\n\n')) lead = '';
    else if (before.endsWith('\n')) lead = '\n';
    else lead = '\n\n';
  }
  let trail = '';
  if (after.length > 0) {
    if (after.startsWith('\n\n')) trail = '';
    else if (after.startsWith('\n')) trail = '';
    else trail = '\n\n';
  }
  return { lead, trail };
}

/** Insert a mermaid fence into markdown at the editor selection (NG-607). */
export function insertMermaidFenceInMarkdown(
  markdown: string,
  source: string,
  selection?: RichDocumentEditorSelection,
  bridge?: ToastEditorSelectionBridge | null,
): string {
  const fence = buildMermaidFence(source);
  const start = markdownSelectionStartOffset(markdown, selection, bridge);
  const end = markdownSelectionEndOffset(markdown, selection, bridge);
  const before = markdown.slice(0, start);
  const after = markdown.slice(end);
  const { lead, trail } = padNewlines(before, after);
  return `${before}${lead}${fence}${trail}${after}`;
}
