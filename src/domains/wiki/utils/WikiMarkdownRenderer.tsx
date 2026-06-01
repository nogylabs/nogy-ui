import type { ComponentProps } from 'react';
import type { Element } from 'hast';
import ReactMarkdown from 'react-markdown';
import {
  isExternalHref,
  wikiRehypePlugins,
  wikiRemarkPlugins,
} from './wiki-markdown';
import { isAllowedExternalImageSrc } from './wiki-image-markdown';
import WikiAuthImage from '../components/WikiAuthImage';
import MermaidRenderer from '../../../shared/rich-document/mermaid/MermaidRenderer';
import { hastDataAttr, resolveWikiImageSrcForView } from './wiki-markdown-hast';
import '../styles/wiki-markdown.css';

type Props = {
  markdown: string;
  className?: string;
  onImageClick?: (src: string) => void;
};

export default function WikiMarkdownRenderer({ markdown, className, onImageClick }: Props) {
  const rootClass = ['wiki-content', 'wiki-markdown-view', className].filter(Boolean).join(' ');

  const renderImg = (
    node: Element | undefined,
    src: string | undefined,
    alt: string | undefined,
    width: string | number | undefined,
    height: string | number | undefined
  ) => {
    if (!src) return null;
    const srcStr = String(src);
    const resolved = resolveWikiImageSrcForView(srcStr, node);
    if (!resolved) return null;

    const cropProps = {
      cropX: hastDataAttr(node, 'data-nogira-crop-x'),
      cropY: hastDataAttr(node, 'data-nogira-crop-y'),
      cropWidth: hastDataAttr(node, 'data-nogira-crop-width'),
      cropHeight: hastDataAttr(node, 'data-nogira-crop-height'),
    };

    if (resolved.startsWith('/api/wiki/attachments/')) {
      return (
        <WikiAuthImage
          src={resolved}
          alt={alt}
          width={width}
          height={height}
          {...cropProps}
          onClick={
            onImageClick
              ? (e) => {
                  e.preventDefault();
                  onImageClick(resolved);
                }
              : undefined
          }
          style={onImageClick ? { cursor: 'zoom-in' } : undefined}
        />
      );
    }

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
        remarkPlugins={wikiRemarkPlugins}
        rehypePlugins={
          wikiRehypePlugins as unknown as ComponentProps<typeof ReactMarkdown>['rehypePlugins']
        }
        components={{
          pre: ({ children }) => <div className="wiki-pre-wrap">{children}</div>,
          code: ({ className, children }) => {
            const lang = /language-(\w+)/.exec(className ?? '')?.[1];
            if (lang === 'mermaid') {
              const source = String(children).replace(/\n$/, '');
              return <MermaidRenderer source={source} />;
            }
            return <code className={className}>{children}</code>;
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
        {markdown || '_Empty page_'}
      </ReactMarkdown>
    </div>
  );
}
