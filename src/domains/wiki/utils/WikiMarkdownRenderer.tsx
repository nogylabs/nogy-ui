import type { ComponentProps } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  isExternalHref,
  wikiRehypePlugins,
  wikiRemarkPlugins,
} from './wiki-markdown';
import { isInternalWikiAttachmentSrc } from './wiki-insert-markup';
import WikiAuthImage from '../components/WikiAuthImage';
import '../styles/wiki-markdown.css';

type Props = {
  markdown: string;
  className?: string;
};

export default function WikiMarkdownRenderer({ markdown, className }: Props) {
  const rootClass = ['wiki-content', 'wiki-markdown-view', className].filter(Boolean).join(' ');
  return (
    <div className={rootClass}>
      <ReactMarkdown
        remarkPlugins={wikiRemarkPlugins}
        rehypePlugins={
          wikiRehypePlugins as unknown as ComponentProps<typeof ReactMarkdown>['rehypePlugins']
        }
        components={{
          img: ({ src, alt, width, height }) => {
            if (!src || !isInternalWikiAttachmentSrc(String(src))) {
              return null;
            }
            return (
              <WikiAuthImage
                src={String(src)}
                alt={alt}
                width={width}
                height={height}
              />
            );
          },
          a: ({ href, children, ...rest }) => {
            const url = href ?? '';
            if (isExternalHref(url)) {
              return (
                <a href={url} target="_blank" rel="noopener noreferrer" {...rest}>
                  {children}
                </a>
              );
            }
            return (
              <a href={url} {...rest}>
                {children}
              </a>
            );
          },
        }}
      >
        {markdown || '_Empty page_'}
      </ReactMarkdown>
    </div>
  );
}
