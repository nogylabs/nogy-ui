import type { ComponentProps, ReactNode } from 'react';
import type { Element } from 'hast';
import ReactMarkdown from 'react-markdown';
import {
  isExternalHref,
  richDocumentRehypePlugins,
  richDocumentRemarkPlugins,
} from './rich-document-sanitize';
import { isAllowedExternalImageSrc } from '../serializer/image-markdown-helpers';
import MermaidRenderer from '../mermaid/MermaidRenderer';

export type RichMarkdownImageCropProps = {
  cropX?: string | number;
  cropY?: string | number;
  cropWidth?: string | number;
  cropHeight?: string | number;
};

export type RichMarkdownImageViewContext = {
  resolvedSrc: string;
  srcStr: string;
  node: Element | undefined;
  alt: string | undefined;
  width: string | number | undefined;
  height: string | number | undefined;
  cropProps: RichMarkdownImageCropProps;
  onImageClick?: (src: string) => void;
};

type Props = {
  markdown: string;
  className?: string;
  contentClassName?: string;
  emptyPlaceholder?: string;
  resolveImageSrcForView: (src: string, node: Element | undefined) => string | null;
  renderAuthenticatedImage: (ctx: RichMarkdownImageViewContext) => ReactNode;
  onImageClick?: (src: string) => void;
};

export function hastDataAttr(node: Element | undefined, name: string): string | undefined {
  if (!node?.properties) return undefined;
  const props = node.properties;
  const camel = name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  const raw = props[name] ?? props[camel];
  if (Array.isArray(raw)) return String(raw[0]);
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'number') return String(raw);
  return undefined;
}

export default function RichMarkdownRendererCore({
  markdown,
  className,
  contentClassName = 'wiki-content wiki-markdown-view',
  emptyPlaceholder = '_Empty_',
  resolveImageSrcForView,
  renderAuthenticatedImage,
  onImageClick,
}: Props) {
  const rootClass = [contentClassName, className].filter(Boolean).join(' ');

  const renderImg = (
    node: Element | undefined,
    src: string | undefined,
    alt: string | undefined,
    width: string | number | undefined,
    height: string | number | undefined,
  ) => {
    if (!src) return null;
    const srcStr = String(src);
    const resolved = resolveImageSrcForView(srcStr, node);
    if (!resolved) return null;

    const cropProps = {
      cropX: hastDataAttr(node, 'data-nogira-crop-x'),
      cropY: hastDataAttr(node, 'data-nogira-crop-y'),
      cropWidth: hastDataAttr(node, 'data-nogira-crop-width'),
      cropHeight: hastDataAttr(node, 'data-nogira-crop-height'),
    };

    const ctx: RichMarkdownImageViewContext = {
      resolvedSrc: resolved,
      srcStr,
      node,
      alt,
      width,
      height,
      cropProps,
      onImageClick,
    };

    const auth = renderAuthenticatedImage(ctx);
    if (auth != null) return auth;

    if (isAllowedExternalImageSrc(resolved)) {
      return (
        <img
          src={resolved}
          alt={alt ?? ''}
          width={width}
          height={height}
          loading="lazy"
          style={{
            maxWidth: '100%',
            height: 'auto',
            cursor: onImageClick ? 'zoom-in' : undefined,
          }}
          onClick={
            onImageClick
              ? (e) => {
                  e.preventDefault();
                  onImageClick(resolved);
                }
              : undefined
          }
        />
      );
    }

    return null;
  };

  return (
    <div className={rootClass}>
      <ReactMarkdown
        remarkPlugins={richDocumentRemarkPlugins}
        rehypePlugins={
          richDocumentRehypePlugins as unknown as ComponentProps<typeof ReactMarkdown>['rehypePlugins']
        }
        components={{
          pre: ({ children }) => <div className="wiki-pre-wrap">{children}</div>,
          code: ({ className: codeClass, children }) => {
            const lang = /language-(\w+)/.exec(codeClass ?? '')?.[1];
            if (lang === 'mermaid') {
              const source = String(children).replace(/\n$/, '');
              return <MermaidRenderer source={source} />;
            }
            return <code className={codeClass}>{children}</code>;
          },
          figure: ({ className: figureClass, children }) => (
            <figure className={figureClass}>{children}</figure>
          ),
          img: ({ node, src, alt, width, height }) =>
            renderImg(node, src, alt, width, height),
          a: ({ href, children }) => {
            const url = href ?? '';
            if (isExternalHref(url)) {
              return (
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              );
            }
            return <a href={url}>{children}</a>;
          },
        }}
      >
        {markdown || emptyPlaceholder}
      </ReactMarkdown>
    </div>
  );
}
