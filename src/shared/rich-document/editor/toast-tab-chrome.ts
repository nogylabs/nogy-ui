/** Toast `previewStyle="tab"` can leak hidden Write/Preview tab labels into `getMarkdown()`. */
const TAB_CHROME_ONLY_RE = /^Write\s*(?:\n\s*)?Preview\s*$/i;

export function isToastTabChromeMarkdown(markdown: string): boolean {
  return TAB_CHROME_ONLY_RE.test(markdown.trim());
}

export function stripToastTabChromeMarkdown(markdown: string): string {
  if (!markdown) return markdown;
  if (isToastTabChromeMarkdown(markdown)) return '';
  return markdown;
}
