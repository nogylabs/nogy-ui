import {
  markdownSelectionStartOffset,
  type RichDocumentEditorSelection,
  type ToastEditorSelectionBridge,
} from '../editor/editor-selection-offset';
import { getToastEditorCaretRect } from './toast-editor-slash-context';

export type MentionTriggerKind = '@' | '#';

export type MentionTriggerContext = {
  trigger: MentionTriggerKind;
  filter: string;
  anchorRect: DOMRect;
};

type ToastEditorInstance = ToastEditorSelectionBridge & {
  wwEditor?: { view: import('prosemirror-view').EditorView };
};

/** True when `ch` is a token boundary before @ / #. */
function isMentionBoundary(ch: string | undefined): boolean {
  if (ch == null || ch === '') return true;
  return /[\s\n([{"'`]/.test(ch);
}

/**
 * Parse `@filter` / `#filter` immediately before markdown caret.
 * Returns null when no trigger or when mid-token (e.g. email local-part).
 */
export function parseMentionTriggerBeforeMarkdownOffset(
  markdown: string,
  offset: number,
): { trigger: MentionTriggerKind; filter: string } | null {
  const before = markdown.slice(0, Math.max(0, Math.min(offset, markdown.length)));
  const match = before.match(/([@#])([^\s@#{}]*)$/);
  if (!match || match.index == null) return null;
  const prev = match.index === 0 ? undefined : before[match.index - 1];
  if (!isMentionBoundary(prev)) return null;
  return {
    trigger: match[1] as MentionTriggerKind,
    filter: match[2] ?? '',
  };
}

function getMentionContextFromProseMirror(
  editorInstance: ToastEditorInstance | null | undefined,
  fallbackEl: HTMLElement | null,
): MentionTriggerContext | null {
  const view = editorInstance?.wwEditor?.view;
  if (!view || (view as { isDestroyed?: boolean }).isDestroyed) return null;

  const { state } = view;
  const from = state.selection.from;
  const before = state.doc.textBetween(Math.max(0, from - 80), from, '\n', '\n');
  const match = before.match(/([@#])([^\s@#{}]*)$/);
  if (!match || match.index == null) return null;
  const absoluteStart = before.length - match[0].length;
  const prev = absoluteStart === 0 ? undefined : before[absoluteStart - 1];
  if (!isMentionBoundary(prev)) return null;

  const anchorRect = getToastEditorCaretRect(editorInstance, fallbackEl);
  if (!anchorRect) return null;
  return {
    trigger: match[1] as MentionTriggerKind,
    filter: match[2] ?? '',
    anchorRect,
  };
}

export function getMentionTriggerContextFromToastEditor(args: {
  markdown: string;
  selection: RichDocumentEditorSelection;
  editorInstance: ToastEditorInstance | null | undefined;
  fallbackEl: HTMLElement | null;
}): MentionTriggerContext | null {
  const pmContext = getMentionContextFromProseMirror(args.editorInstance, args.fallbackEl);
  if (pmContext) return pmContext;

  const offset = markdownSelectionStartOffset(
    args.markdown,
    args.selection,
    args.editorInstance,
  );
  const parsed = parseMentionTriggerBeforeMarkdownOffset(args.markdown, offset);
  if (!parsed) return null;
  const anchorRect = getToastEditorCaretRect(args.editorInstance, args.fallbackEl);
  if (!anchorRect) return null;
  return { ...parsed, anchorRect };
}
