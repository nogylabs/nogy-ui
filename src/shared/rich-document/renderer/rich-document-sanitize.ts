import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import type { Schema } from 'hast-util-sanitize';

/**
 * rehype-raw stores HTML attributes on HAST nodes in camelCase (`dataActivityId`),
 * not kebab-case (`data-activity-id`). Use `data*` so mention/crop attrs survive sanitize
 * (NGB-054 §3).
 */
const MENTION_HOST_ATTRS = ['class', 'className', 'data*'] as const;

/** NG-517 — single sanitizer authority for all rich-document hosts. */
export const richDocumentSanitizeSchema: Schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'img', 'br', 'figure', 'div', 'span'],
  attributes: {
    ...defaultSchema.attributes,
    a: [...(defaultSchema.attributes?.a ?? ['href']), ...MENTION_HOST_ATTRS],
    span: [...MENTION_HOST_ATTRS],
    div: [...MENTION_HOST_ATTRS],
    img: ['src', 'width', 'height', 'alt', ...MENTION_HOST_ATTRS],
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
