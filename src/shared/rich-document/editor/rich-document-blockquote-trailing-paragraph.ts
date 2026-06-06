import { TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';

type ToastEditorWithWw = {
  isWysiwygMode?: () => boolean;
  wwEditor?: { view: EditorView };
};

function findBlockquoteDepth($from: EditorView['state']['selection']['$from']): number {
  for (let d = $from.depth; d >= 0; d -= 1) {
    if ($from.node(d).type.name === 'blockQuote') return d;
  }
  return -1;
}

/** After blockquote wrap, insert sibling empty `<p>` and focus it (NGB-052-D2). */
export function ensureTrailingParagraphAfterBlockQuote(
  inst: ToastEditorWithWw,
  onDone?: () => void,
): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (inst.isWysiwygMode && !inst.isWysiwygMode()) {
        onDone?.();
        return;
      }

      const view = inst.wwEditor?.view;
      if (!view) {
        onDone?.();
        return;
      }

      const { state } = view;
      const { schema, selection, doc } = state;
      const $from = selection.$from;
      const blockquoteDepth = findBlockquoteDepth($from);

      // blockQuote toggled off — nothing to do
      if (blockquoteDepth < 0) {
        onDone?.();
        return;
      }

      const parentDepth = blockquoteDepth - 1;
      if (parentDepth < 0) {
        onDone?.();
        return;
      }

      const blockquoteIndex = $from.index(parentDepth);
      const parent = $from.node(parentDepth);
      const nextSibling = parent.childCount > blockquoteIndex + 1 ? parent.child(blockquoteIndex + 1) : null;
      const blockquoteEnd = $from.after(blockquoteDepth);

      if (nextSibling?.type.name === 'paragraph') {
        const selTr = state.tr.setSelection(
          TextSelection.create(doc, Math.min(blockquoteEnd + 1, doc.content.size)),
        );
        view.dispatch(selTr.scrollIntoView());
        onDone?.();
        return;
      }

      const paragraph = schema.nodes.paragraph.create();
      let tr = state.tr.insert(blockquoteEnd, paragraph);
      const cursorPos = Math.min(blockquoteEnd + 1, tr.doc.content.size);
      tr = tr.setSelection(TextSelection.create(tr.doc, cursorPos));
      view.dispatch(tr.scrollIntoView());
      onDone?.();
    });
  });
}
