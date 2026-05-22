import ReactMarkdown from 'react-markdown';
import { isExternalHref, wikiRehypePlugins, wikiRemarkPlugins } from './wiki-markdown';
import '../styles/wiki-markdown.css';

type Props = {
  markdown: string;
  className?: string;
};

export default function WikiMarkdownRenderer({ markdown, className }: Props) {
  return (
    <div className={className ? `wiki-markdown-view ${className}` : 'wiki-markdown-view'}>
      <ReactMarkdown
        remarkPlugins={wikiRemarkPlugins}
        rehypePlugins={wikiRehypePlugins}
        components={{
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
