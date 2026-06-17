import {
  markdownSelectionStartOffset,
  type RichDocumentEditorSelection,
  type ToastEditorSelectionBridge,
} from '../editor/editor-selection-offset';

/** Slash filter at markdown caret — `/` alone yields `''` (show all commands). */
export function parseSlashFilterBeforeMarkdownOffset(markdown: string, offset: number): string | null {
  const before = markdown.slice(0, Math.max(0, Math.min(offset, markdown.length)));
  const match = before.match(/\/([a-z][a-z-]*)?$/i);
  if (!match) return null;
  return match[1] ?? '';
}

type ToastEditorInstance = ToastEditorSelectionBridge & {
  wwEditor?: { view: import('prosemirror-view').EditorView };
};

export function getToastEditorCaretRect(
  editorInstance: ToastEditorInstance | null | undefined,
  fallbackEl: HTMLElement | null,
): DOMRect | null {
  const view = editorInstance?.wwEditor?.view;
  if (view && !(view as { isDestroyed?: boolean }).isDestroyed) {
    const coords = view.coordsAtPos(view.state.selection.from);
    return new DOMRect(coords.left, coords.top, 0, Math.max(1, coords.bottom - coords.top));
  }
  if (!fallbackEl) return null;
  const prose = fallbackEl.querySelector('.ProseMirror');
  const target = (prose ?? fallbackEl) as HTMLElement;
  const selection = window.getSelection();
  if (selection?.rangeCount) {
    const range = selection.getRangeAt(0).cloneRange();
    range.collapse(true);
    const rects = range.getClientRects();
    if (rects.length > 0) {
      return rects[rects.length - 1];
    }
  }
  return target.getBoundingClientRect();
}

function getSlashContextFromProseMirror(
  editorInstance: ToastEditorInstance | null | undefined,
  fallbackEl: HTMLElement | null,
): { filter: string; anchorRect: DOMRect } | null {
  const view = editorInstance?.wwEditor?.view;
  if (!view || (view as { isDestroyed?: boolean }).isDestroyed) return null;

  const { state } = view;
  const from = state.selection.from;
  const before = state.doc.textBetween(Math.max(0, from - 80), from, '\n', '\n');
  const match = before.match(/\/([a-z][a-z-]*)?$/i);
  if (!match) return null;

  const anchorRect = getToastEditorCaretRect(editorInstance, fallbackEl);
  if (!anchorRect) return null;
  return { filter: match[1] ?? '', anchorRect };
}

export function getSlashCommandContextFromToastEditor(args: {
  markdown: string;
  selection: RichDocumentEditorSelection;
  editorInstance: ToastEditorInstance | null | undefined;
  fallbackEl: HTMLElement | null;
}): { filter: string; anchorRect: DOMRect } | null {
  const pmContext = getSlashContextFromProseMirror(args.editorInstance, args.fallbackEl);
  if (pmContext) return pmContext;

  const offset = markdownSelectionStartOffset(
    args.markdown,
    args.selection,
    args.editorInstance,
  );
  const filter = parseSlashFilterBeforeMarkdownOffset(args.markdown, offset);
  if (filter === null) return null;
  const anchorRect = getToastEditorCaretRect(args.editorInstance, args.fallbackEl);
  if (!anchorRect) return null;
  return { filter, anchorRect };
}
