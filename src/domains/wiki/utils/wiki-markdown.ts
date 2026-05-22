import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';

/** Single remark/rehype registry — View, preview, and NG-513 snippets must use this. */
export const wikiRemarkPlugins = [remarkGfm];
export const wikiRehypePlugins = [rehypeSanitize];

export function isExternalHref(href: string | undefined): boolean {
  if (!href) return false;
  return /^https?:\/\//i.test(href);
}
