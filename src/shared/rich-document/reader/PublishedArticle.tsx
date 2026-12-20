import {useRef, type ComponentProps, type ReactNode} from 'react';
import ReadOnlyMarkdown from '../renderer/ReadOnlyMarkdown';
import WikiDiagramBlock from './WikiDiagramBlock';
import WikiCodeBlock from './WikiCodeBlock';
import MermaidRenderer from '../mermaid/MermaidRenderer';
import ActionIconButton from '../../components/ActionIconButton';
import PublicCallout from './PublicCallout';
import {X} from 'lucide-react';
import './public-reader-blocks.css';

function Diagram({source}:{source:string}){
  const dialog=useRef<HTMLDialogElement>(null);
  return <>
    <WikiDiagramBlock source={source} onOpenModal={()=>dialog.current?.showModal()}/>
    <dialog ref={dialog} className="doc-diagram" aria-label="Diagram">
      <ActionIconButton icon={X} title="Close diagram" onClick={()=>dialog.current?.close()}/>
      <MermaidRenderer source={source}/>
    </dialog>
  </>;
}

type Heading={line:number;level:number;title:string};
export function outline(body:string):Heading[]{
  let fenced=false;
  const result:Heading[]=[];
  body.split('\n').forEach((line,index)=>{
    if (/^\s*(?:```|~~~)/.test(line))fenced=!fenced;
    const match=!fenced && /^(#{1,6})\s+(.+)/.exec(line);
    if(match)result.push({line:index,level:match[1].length,title:match[2].replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*_`]/g,'')});
  });
  return result;
}

function unescapeLayoutJsonBody(body:string){
  return body.replace(/\\u007b\\u007b/gi,'{{').replace(/\\u007d\\u007d/gi,'}}');
}
function macroAttr(raw:string, name:string){
  return raw.match(new RegExp(name+'="([^"]*)"'))?.[1];
}
function layoutGrid(preset:string, ratio?:string){
  const n=Number(ratio);
  if((preset==='50/50'||preset==='30/70'||preset==='70/30') && Number.isInteger(n) && n>=20 && n<=80){
    return `minmax(0,${n}fr) minmax(0,${100-n}fr)`;
  }
  if(preset==='100') return '1fr';
  if(preset==='30/70') return 'minmax(0,3fr) minmax(0,7fr)';
  if(preset==='70/30') return 'minmax(0,7fr) minmax(0,3fr)';
  if(preset==='33/33/33') return 'repeat(3,minmax(0,1fr))';
  return 'minmax(0,1fr) minmax(0,1fr)';
}

type Segment =
  | {kind:'markdown'; text:string}
  | {kind:'callout'; type:string; body:string}
  | {kind:'layout'; preset:string; ratio?:string; columns:string[]};

function splitPublicBlocks(body:string):Segment[]{
  const segments:Segment[]=[];
  const lines=body.replace(/\r\n?/g,'\n').split('\n');
  let fenced=false, fence='';
  let buf:string[]=[];
  const flush=()=>{
    if(buf.length){segments.push({kind:'markdown',text:buf.join('\n')});buf=[];}
  };
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    const fenceMatch=/^\s*(```|~~~)/.exec(line);
    if(fenceMatch){
      if(!fenced){fenced=true;fence=fenceMatch[1];}
      else if(fenceMatch[1]===fence){fenced=false;fence='';}
      buf.push(line);continue;
    }
    if(!fenced){
      const layout=/^\s*\{\{layout\b([^}]*)\}\}\s*$/.exec(line);
      const callout=/^\s*\{\{callout\b([^}]*)\}\}\s*$/.exec(line);
      if(layout || callout){
        const close=layout?'{{/layout}}':'{{/callout}}';
        const collected:string[]=[];
        i+=1;
        while(i<lines.length && lines[i].trim()!==close){collected.push(lines[i]);i+=1;}
        flush();
        if(layout){
          try{
            const parsed=JSON.parse(unescapeLayoutJsonBody(collected.join('\n').trim())) as {columns?:{markdown?:string}[]};
            segments.push({
              kind:'layout',
              preset:macroAttr(layout[1],'preset')||'50/50',
              ratio:macroAttr(layout[1],'ratio'),
              columns:(parsed.columns||[]).map(col=>col.markdown||''),
            });
          }catch{/* drop broken layout */}
        }else{
          segments.push({kind:'callout',type:macroAttr(callout![1],'type')||'info',body:collected.join('\n')});
        }
        continue;
      }
    }
    buf.push(line);
  }
  flush();
  return segments;
}

type Components=NonNullable<ComponentProps<typeof ReadOnlyMarkdown>['components']>;
function MarkdownBody({body,articleBase,api,headings}:{body:string;articleBase:string;api:string;headings:Heading[]}){
  const heading=(Tag:'h1'|'h2'|'h3'|'h4'|'h5'|'h6')=>
    function Section({node,children}:{node?:{position?:{start:{line:number}}};children?:ReactNode}){
      const id='section-'+((node?.position?.start.line||1)-1);
      return <Tag id={id}>{children}<a className="doc-anchor" href={'#'+id} aria-label="Link to section">#</a></Tag>;
    };
  const components:Components={
    h1:heading('h1'),h2:heading('h2'),h3:heading('h3'),h4:heading('h4'),h5:heading('h5'),h6:heading('h6'),
    pre:({node,children})=>{
      const code=node?.children[0];
      if(code?.type!=='element'||code.tagName!=='code'||code.children[0]?.type!=='text')return <pre>{children}</pre>;
      const lang=String(code.properties.className||'').replace(/^language-/,'');
      const source=code.children[0].value.replace(/\n$/,'');
      return lang.toLowerCase()==='mermaid'?<Diagram source={source}/>:<WikiCodeBlock lang={lang} source={source}/>;
    },
    table:({children})=><div className="doc-table" tabIndex={0}><table>{children}</table></div>,
    img:({src,alt})=>typeof src==='string' && /^\/assets\/[a-f0-9]{64}\/preview$/.test(src)?
      <a href={api+src.slice(0,-8)}><img loading="lazy" alt={alt||''} src={api+src}/></a>:null,
    a:({href,children})=>{
      if(href==='#contents')return <span className="doc-contents">{headings.map(h=><a key={h.line} href={'#section-'+h.line}>{h.title}</a>)}</span>;
      if(href && /^\/docs\/[a-z0-9-]+$/.test(href))return <a href={articleBase+href.slice(6)}>{children}</a>;
      if(href && /^\/assets\/[a-f0-9]{64}$/.test(href))return <a href={api+href}>{children}</a>;
      if(href?.startsWith('https://') || href?.startsWith('#'))return <a href={href} rel="noreferrer noopener">{children}</a>;
      return <>{children}</>;
    }
  };
  return <ReadOnlyMarkdown components={components}
    allowedElements={['p','ul','ol','li','strong','em','del','blockquote','hr','br','pre','code','h1','h2','h3','h4','h5','h6','table','thead','tbody','tr','th','td','a','img']}>{body}</ReadOnlyMarkdown>;
}

function PublicBlocks({body,articleBase,api,headings}:{body:string;articleBase:string;api:string;headings:Heading[]}){
  return <>{splitPublicBlocks(body).map((segment,index)=>{
    if(segment.kind==='markdown') return <MarkdownBody key={index} body={segment.text} articleBase={articleBase} api={api} headings={headings}/>;
    if(segment.kind==='callout') return <PublicCallout key={index} type={segment.type}><PublicBlocks body={segment.body} articleBase={articleBase} api={api} headings={headings}/></PublicCallout>;
    return <div key={index} className="wiki-layout-block"><div className="wiki-layout-grid" style={{gridTemplateColumns:layoutGrid(segment.preset,segment.ratio)}}>
      {segment.columns.map((column,col)=><div key={col} className="wiki-layout-column"><PublicBlocks body={column} articleBase={articleBase} api={api} headings={headings}/></div>)}
    </div></div>;
  })}</>;
}

export default function PublishedArticle({body,articleBase='/docs/',api='',headings=[]}:{
  body:string;articleBase?:string;api?:string;headings?:Heading[];
}) {
  return <div className="wiki-markdown doc-body"><PublicBlocks body={body} articleBase={articleBase} api={api} headings={headings}/></div>;
}
