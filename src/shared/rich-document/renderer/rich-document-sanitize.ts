import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import type { Schema } from 'hast-util-sanitize';

/** NG-517 — single sanitizer authority for all rich-document hosts. */
export const richDocumentSanitizeSchema: Schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'img', 'br', 'figure'],
  attributes: {
    ...defaultSchema.attributes,
    img: [
      'src',
      'width',
      'height',
      'alt',
      'data-nogira-crop-x',
      'data-nogira-crop-y',
      'data-nogira-crop-width',
      'data-nogira-crop-height',
      'data-wiki-attachment-id',
      'data-wiki-persist-src',
      'data-wiki-align',
    ],
    figure: ['className', 'class'],
  },
  protocols: {
    ...defaultSchema.protocols,
    src: ['https', 'http'],
  },
};

export const richDocumentRemarkPlugins = [remarkGfm, remarkBreaks];
export const richDocumentRehypePlugins = [
  rehypeRaw,
  [rehypeSanitize, richDocumentSanitizeSchema],
] as const;

export function isExternalHref(href: string | undefined): boolean {
  if (!href) return false;
  if (href.startsWith('/api/wiki/attachments/')) return false;
  if (href.startsWith('/api/activities/')) return false;
  return /^https:\/\//i.test(href);
}
