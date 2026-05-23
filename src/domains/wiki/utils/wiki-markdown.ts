import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import type { Schema } from 'hast-util-sanitize';

/** Allow wiki `<img>` and hard breaks from Toast / remark-breaks (NG-514 view parity). */
const wikiSanitizeSchema: Schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'img', 'br'],
  attributes: {
    ...defaultSchema.attributes,
    img: ['src', 'width', 'height', 'alt'],
  },
};

/**
 * Single remark/rehype registry — View and edit export must share this (NG-512 / NG-514).
 * remark-breaks: single newlines → `<br>` (matches Toast WYSIWYG line breaks in view).
 */
export const wikiRemarkPlugins = [remarkGfm, remarkBreaks];
export const wikiRehypePlugins = [rehypeRaw, [rehypeSanitize, wikiSanitizeSchema]] as const;

export function isExternalHref(href: string | undefined): boolean {
  if (!href) return false;
  if (href.startsWith('/api/wiki/attachments/')) return false;
  return /^https?:\/\//i.test(href);
}
