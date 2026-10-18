/** NG-722-P19-D — exact cursor split for block-level inserts. */

export type BlockInsertSplit = {
  before: string;
  after: string;
};

/** Remove `/` or `/command` immediately before `offset`; caret stays at split boundary. */
export function stripSlashCommandBeforeOffset(
  markdown: string,
  offset: number,
): { markdown: string; offset: number } {
  const caret = Math.max(0, Math.min(offset, markdown.length));
  const before = markdown.slice(0, caret);
  const after = markdown.slice(caret);
  const match = before.match(/\/([a-z][a-z-]*)?$/i);
  if (!match || match.index == null) {
    return { markdown, offset: caret };
  }
  const strippedBefore = before.slice(0, match.index);
  const removed = before.length - strippedBefore.length;
  return {
    markdown: `${strippedBefore}${after}`,
    offset: caret - removed,
  };
}

/** Split markdown at caret; optional slash trigger stripped without shifting boundary incorrectly. */
export function splitMarkdownAtOffset(markdown: string, offset: number): BlockInsertSplit {
  const { markdown: stripped, offset: caret } = stripSlashCommandBeforeOffset(markdown, offset);
  return {
    before: stripped.slice(0, caret),
    after: stripped.slice(caret),
  };
}
