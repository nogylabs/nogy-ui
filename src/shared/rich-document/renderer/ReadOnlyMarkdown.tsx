import type { ComponentProps } from 'react';
import ReactMarkdown from 'react-markdown';
import { richDocumentRehypePlugins, richDocumentRemarkPlugins } from './rich-document-sanitize';

type Props = ComponentProps<typeof ReactMarkdown>;

/** Both Wiki hosts share GFM, line breaks and sanitisation. Only staff resolve mentions. */
export default function ReadOnlyMarkdown(props:Props) {
  return <ReactMarkdown {...props} remarkPlugins={richDocumentRemarkPlugins}
    rehypePlugins={richDocumentRehypePlugins as unknown as Props['rehypePlugins']}/>;
}
