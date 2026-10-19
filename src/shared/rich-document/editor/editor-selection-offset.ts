import {
  wysiwygCaretMarkdownEndOffset,
  wysiwygCaretMarkdownStartOffset,
  type ToastWysiwygCaretBridge,
} from './wysiwyg-caret-markdown-offset';

export type RichDocumentEditorSelection =
  | [from: number, to: number]
  | [[line: number, col: number], [line: number, col: number]]
  | null
  | undefined;

export type ToastEditorSelectionBridge = ToastWysiwygCaretBridge;

function isFlatSelection(
  selection: RichDocumentEditorSelection,
): selection is [number, number] {
  return (
    Array.isArray(selection) &&
    selection.length === 2 &&
    typeof selection[0] === 'number' &&
    typeof selection[1] === 'number'
  );
}

function isLineColSelection(
  selection: RichDocumentEditorSelection,
): selection is [[number, number], [number, number]] {
  return (
    Array.isArray(selection) &&
    selection.length === 2 &&
    Array.isArray(selection[0]) &&
    Array.isArray(selection[1])
  );
}

/** Markdown string index at selection start (WYSIWYG-safe when `bridge` has wwEditor + convertor). */
export function markdownSelectionStartOffset(
  markdown: string,
  selection: RichDocumentEditorSelection,
  bridge?: ToastWysiwygCaretBridge | null,
): number {
  if (bridge?.isWysiwygMode?.() && isFlatSelection(selection)) {
    const wwOffset = wysiwygCaretMarkdownStartOffset(bridge);
    if (wwOffset !== null) {
      return Math.min(Math.max(0, wwOffset), markdown.length);
    }
  }
  return selectionStartOffset(markdown, selection);
}

/** Markdown string index at selection end (WYSIWYG-safe when `bridge` has wwEditor + convertor). */
export function markdownSelectionEndOffset(
  markdown: string,
  selection: RichDocumentEditorSelection,
  bridge?: ToastWysiwygCaretBridge | null,
): number {
  if (bridge?.isWysiwygMode?.() && isFlatSelection(selection)) {
    const wwOffset = wysiwygCaretMarkdownEndOffset(bridge);
    if (wwOffset !== null) {
      return Math.min(Math.max(0, wwOffset), markdown.length);
    }
  }
  return selectionEndOffset(markdown, selection);
}

/**
 * Low-level offset from selection shape.
 * Flat `[n,n]` is a markdown index only for markdown-tab / textarea callers.
 */
export function selectionStartOffset(
  markdown: string,
  selection: RichDocumentEditorSelection,
): number {
  if (!selection) return markdown.length;
  if (isFlatSelection(selection)) {
    return Math.min(Math.max(0, selection[0]), markdown.length);
  }
  if (isLineColSelection(selection)) {
    const [start] = selection;
    const [line, col] = start;
    const lines = markdown.split('\n');
    let offset = 0;
    for (let i = 0; i < line - 1 && i < lines.length; i++) {
      offset += lines[i].length + 1;
    }
    offset += Math.max(0, col - 1);
    return Math.min(offset, markdown.length);
  }
  return markdown.length;
}

export function selectionEndOffset(
  markdown: string,
  selection: RichDocumentEditorSelection,
): number {
  if (!selection) return markdown.length;
  if (isFlatSelection(selection)) {
    return Math.min(Math.max(0, selection[1]), markdown.length);
  }
  if (isLineColSelection(selection)) {
    const [, end] = selection;
    const [line, col] = end;
    const lines = markdown.split('\n');
    let offset = 0;
    for (let i = 0; i < line - 1 && i < lines.length; i++) {
      offset += lines[i].length + 1;
    }
    offset += Math.max(0, col - 1);
    return Math.min(offset, markdown.length);
  }
  return selectionStartOffset(markdown, selection);
}
