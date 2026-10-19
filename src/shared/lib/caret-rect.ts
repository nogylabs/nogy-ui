/** Best-effort caret screen position for popovers (contenteditable or textarea). */
export function getCaretClientRect(fallbackEl: HTMLElement): DOMRect {
  const selection = window.getSelection();
  if (selection && selection.rangeCount > 0) {
    const range = selection.getRangeAt(0).cloneRange();
    range.collapse(true);
    const rects = range.getClientRects();
    if (rects.length > 0) {
      return rects[rects.length - 1];
    }
    const box = range.getBoundingClientRect();
    if (box.height > 0 || box.width > 0 || box.top > 0) {
      return box;
    }
  }
  return fallbackEl.getBoundingClientRect();
}

/** Approximate caret position inside a textarea (for sticky notes). */
export function getTextareaCaretClientRect(textarea: HTMLTextAreaElement): DOMRect {
  const caret = textarea.selectionStart ?? textarea.value.length;
  const style = window.getComputedStyle(textarea);
  const lineHeight = parseFloat(style.lineHeight) || 16;
  const paddingLeft = parseFloat(style.paddingLeft) || 0;
  const paddingTop = parseFloat(style.paddingTop) || 0;
  const textBefore = textarea.value.slice(0, caret);
  const lines = textBefore.split('\n');
  const lineIndex = lines.length - 1;
  const lineText = lines[lineIndex] ?? '';

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const lineWidth = ctx
    ? (ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
      ctx.measureText(lineText).width)
    : lineText.length * 7;

  const base = textarea.getBoundingClientRect();
  return new DOMRect(
    base.left + paddingLeft + lineWidth,
    base.top + paddingTop + lineIndex * lineHeight - textarea.scrollTop,
    0,
    lineHeight,
  );
}

/** Text before caret inside a contenteditable root (for `/command` detection). */
export function getTextBeforeCaretInRoot(root: HTMLElement, maxChars = 120): string {
  const sel = window.getSelection();
  if (!sel?.rangeCount) return '';
  const anchor = sel.anchorNode;
  if (!anchor || !root.contains(anchor)) return '';
  const range = document.createRange();
  range.selectNodeContents(root);
  range.setEnd(anchor, sel.anchorOffset);
  const text = range.toString();
  return text.length > maxChars ? text.slice(-maxChars) : text;
}

export function parseSlashFilterBeforeCaret(root: HTMLElement): string | null {
  const text = getTextBeforeCaretInRoot(root);
  const match = text.match(/\/([a-z][a-z-]*)?$/i);
  return match ? (match[1] ?? '') : null;
}
