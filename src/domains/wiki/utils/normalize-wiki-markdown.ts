/** NG-512 — mirror nogira-core wiki-normalize-markdown.ts */
export function normalizeWikiMarkdown(input: string): string {
  const unified = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = unified.split('\n').map((line) => line.replace(/[ \t]+$/, ''));
  let result = lines.join('\n');
  if (result.length > 0 && !result.endsWith('\n')) {
    result += '\n';
  }
  return result;
}

export function markdownByteLength(markdown: string): number {
  return new TextEncoder().encode(markdown).length;
}

/** NG-512 soft UX warning threshold */
export const WIKI_SOFT_WARN_MARKDOWN_BYTES = 250 * 1024;

export function isLargeWikiDocument(markdown: string): boolean {
  return markdownByteLength(markdown) >= WIKI_SOFT_WARN_MARKDOWN_BYTES;
}
