/** Toast UI `getSelection()` — flat offsets or 1-based line/col pairs. */
export type RichDocumentEditorSelection =
  | [from: number, to: number]
  | [[line: number, col: number], [line: number, col: number]]
  | null
  | undefined;

export function selectionStartOffset(
  markdown: string,
  selection: RichDocumentEditorSelection,
): number {
  if (!selection) return markdown.length;
  if (
    Array.isArray(selection) &&
    selection.length === 2 &&
    typeof selection[0] === 'number' &&
    typeof selection[1] === 'number'
  ) {
    return Math.min(Math.max(0, selection[0]), markdown.length);
  }
  if (
    Array.isArray(selection) &&
    selection.length === 2 &&
    Array.isArray(selection[0]) &&
    Array.isArray(selection[1])
  ) {
    const [start] = selection as [[number, number], [number, number]];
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
  if (
    Array.isArray(selection) &&
    selection.length === 2 &&
    typeof selection[0] === 'number' &&
    typeof selection[1] === 'number'
  ) {
    return Math.min(Math.max(0, selection[1]), markdown.length);
  }
  if (
    Array.isArray(selection) &&
    selection.length === 2 &&
    Array.isArray(selection[0]) &&
    Array.isArray(selection[1])
  ) {
    const [, end] = selection as [[number, number], [number, number]];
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
