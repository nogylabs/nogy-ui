import { buildMermaidFence } from '../../../shared/rich-document/mermaid/mermaid-validation';

/** Toast UI `getSelection()` — flat offsets or 1-based line/col pairs. */
type WikiEditorSelection =
  | [from: number, to: number]
  | [[line: number, col: number], [line: number, col: number]]
  | null
  | undefined;

function selectionStartOffset(markdown: string, selection: WikiEditorSelection): number {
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

/** Insert a mermaid fence into markdown at the editor selection (NG-607-I01). */
export function insertMermaidFenceInMarkdown(
  markdown: string,
  source: string,
  selection?: WikiEditorSelection,
): string {
  const fence = buildMermaidFence(source);
  const start = selectionStartOffset(markdown, selection);
  const end =
    selection &&
    Array.isArray(selection) &&
    selection.length === 2 &&
    typeof selection[0] === 'number' &&
    typeof selection[1] === 'number'
      ? Math.min(Math.max(start, selection[1]), markdown.length)
      : start;
  const before = markdown.slice(0, start);
  const after = markdown.slice(end);
  const { lead, trail } = padNewlines(before, after);
  return `${before}${lead}${fence}${trail}${after}`;
}
