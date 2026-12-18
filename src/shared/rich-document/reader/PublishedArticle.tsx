import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function PublishedArticle({body,articleBase='/docs/'}:{body:string;articleBase?:string}) {
  const heading=({node,children}:{node?:{position?:{start:{line:number}}};children?:React.ReactNode})=>
    <h2 id={'section-'+((node?.position?.start.line || 1)-1)}>{children}</h2>;
  return <Markdown remarkPlugins={[remarkGfm]} skipHtml allowedElements={['p','ul','ol','li','strong','em','del','blockquote','hr','br','pre','code','h1','h2','h3','h4','h5','h6','table','thead','tbody','tr','th','td','a']}
    components={{h1:heading,h2:heading,h3:heading,h4:heading,h5:heading,h6:heading,
      a:({href,children})=>href && /^\/docs\/[a-z0-9-]+$/.test(href)?<a href={articleBase+href.slice(6)}>{children}</a>:href?.startsWith('https://')?<a href={href} rel="noreferrer noopener">{children}</a>:<>{children}</>}}>{body}</Markdown>;
}
