/** Toast editor surface for WYSIWYG caret → markdown index (NG-722-P20-B). */
export type ToastWysiwygCaretBridge = {
  isWysiwygMode?: () => boolean;
  wwEditor?: { view: import('prosemirror-view').EditorView };
  convertor?: { toMarkdownText: (wwNode: unknown) => string };
};

function getToastConvertor(
  inst: ToastWysiwygCaretBridge,
): { toMarkdownText: (wwNode: unknown) => string } | null {
  const convertor = inst.convertor;
  if (!convertor || typeof convertor.toMarkdownText !== 'function') {
    return null;
  }
  return convertor;
}

/** Serialize WW document content `[0, pmPos)` with the same convertor as `getMarkdown()`. */
export function wysiwygPmPosToMarkdownOffset(
  inst: ToastWysiwygCaretBridge,
  pmPos: number,
): number | null {
  const view = inst.wwEditor?.view;
  const convertor = getToastConvertor(inst);
  if (!view || !convertor || (view as { isDestroyed?: boolean }).isDestroyed) {
    return null;
  }

  const { doc, schema } = view.state;
  const clamped = Math.max(0, Math.min(pmPos, doc.content.size));
  if (clamped <= 0) {
    return 0;
  }

  const slice = doc.slice(0, clamped);
  const prefixDoc = schema.topNodeType.create(null, slice.content);
  const prefixMd = convertor.toMarkdownText(prefixDoc);
  return prefixMd.length;
}

export function wysiwygCaretMarkdownStartOffset(inst: ToastWysiwygCaretBridge): number | null {
  const view = inst.wwEditor?.view;
  if (!view || (view as { isDestroyed?: boolean }).isDestroyed) {
    return null;
  }
  return wysiwygPmPosToMarkdownOffset(inst, view.state.selection.from);
}

export function wysiwygCaretMarkdownEndOffset(inst: ToastWysiwygCaretBridge): number | null {
  const view = inst.wwEditor?.view;
  if (!view || (view as { isDestroyed?: boolean }).isDestroyed) {
    return null;
  }
  return wysiwygPmPosToMarkdownOffset(inst, view.state.selection.to);
}
