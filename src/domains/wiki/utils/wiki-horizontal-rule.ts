/** NG-722-P16 — CommonMark thematic break on its own line (up to 3 leading spaces). */
const STANDALONE_HR_LINE_RE = /^ {0,3}(-{3,}|\*{3,}|_{3,})[ \t]*$/;

const CODE_FENCE_SPLIT_RE = /(```[^\n]*\n[\s\S]*?\n```)/g;

function canonicalizeHrLine(line: string): string {
  if (!STANDALONE_HR_LINE_RE.test(line)) return line;
  const indent = line.match(/^ */)?.[0] ?? '';
  return `${indent}---`;
}

/** Rewrite standalone `***` / `___` horizontal rules to `---` outside code fences. */
export function canonicalizeWikiHorizontalRules(markdown: string): string {
  const parts = markdown.split(CODE_FENCE_SPLIT_RE);
  return parts
    .map((part, index) => {
      if (index % 2 === 1) return part;
      return part
        .split('\n')
        .map((line) => canonicalizeHrLine(line))
        .join('\n');
    })
    .join('');
}
