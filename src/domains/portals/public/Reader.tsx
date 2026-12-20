import {PanelLeftClose,PanelLeftOpen} from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import PublishedArticle, {outline} from '../../../shared/rich-document/reader/PublishedArticle';
import { useEffect, useState, useLayoutEffect, useRef } from 'react';
import { articleHref, basePath, homeUrl, portalRoute, portalRouteFromPath, publicApi, publicRequest, spaceKind } from './client';

type Entry={id:string;title:string;slug:string;parentId?:string|null};
type Article={slug:string;title:string;body:string;files:{id:string;name:string;image:boolean}[]};
export default function Reader({welcome,sections=['welcome','articles']}:{welcome?:string;sections?:string[]}){
  const [tree,setTree]=useState<Entry[]>([]),[article,setArticle]=useState<Article|null>(null);
  const [query,setQuery]=useState(''),[results,setResults]=useState<Entry[]>([]),[next,setNext]=useState<string|null>(null);
  const [error,setError]=useState(''),[loading,setLoading]=useState(true);
  const [generation,refresh]=useState(0);
  const [collapsed,collapse]=useState(false);
  const [mobileOpen,showMobile]=useState(false);
  const more=useRef<AbortController|null>(null);
  const navigationIntent=useRef(false);
  const [route,setRoute]=useState(portalRoute);
  const [initial,setInitial]=useState(()=>!!document.getElementById('initial-article'));
  useLayoutEffect(()=>{
    if(!loading&&initial){document.getElementById('initial-article')?.remove();setInitial(false)}
  },[loading,initial]);
  useEffect(()=>{
    const pop=()=>{navigationIntent.current=true;setRoute(portalRouteFromPath());showMobile(false);setQuery('');refresh(n=>n+1)};
    const resume=(event:Event)=>{
      if (event instanceof PageTransitionEvent && !event.persisted) return;
      if (!document.hidden) refresh(n=>n+1);
    };
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('pageshow',resume);
    function open(e:MouseEvent){
      if(e.button||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      const a=e.target instanceof Element?e.target.closest('a'):null;
      if(!a||a.target||a.origin!==location.origin||a.hash||a.search||!a.pathname.startsWith(basePath+'/'))return;
      const next=a.pathname.slice(basePath.length);
      if(next!=='/'&&!/^\/(?:docs|articles)\/[a-z0-9-]+$/.test(next))return;
      e.preventDefault();
      if(next===location.pathname.slice(basePath.length))return;
      history.pushState({},'',a.pathname);pop();
    }
    window.addEventListener('popstate',pop);document.addEventListener('click',open);
    return ()=>{window.removeEventListener('pageshow',resume);document.removeEventListener('visibilitychange',resume);window.removeEventListener('popstate',pop);document.removeEventListener('click',open)};
  },[]);
  const slug=route.match(/^\/docs\/([a-z0-9-]+)$/)?.[1];
  useEffect(()=>{
    const c=new AbortController();
    setLoading(true);setError('');
    Promise.all([publicRequest<{articles:Entry[]}>('/docs/tree','GET',undefined,c.signal),slug?publicRequest<Article>('/docs/'+slug,'GET',undefined,c.signal):null])
      .then(([data,doc])=>{if(c.signal.aborted)return;if(doc && doc.slug!==slug){location.replace(articleHref(doc.slug));return;}setTree(data.articles);
        const canonical=document.querySelector<HTMLLinkElement>('link[rel=canonical]');
        if(canonical)canonical.href=location.origin+location.pathname;
        if(doc)requestAnimationFrame(()=>{
          const hash=location.hash.slice(1);
          if(hash)document.getElementById(hash)?.scrollIntoView();
          else if(navigationIntent.current){document.getElementById('article')?.focus({preventScroll:true});window.scrollTo(0,0)}
          navigationIntent.current=false;
        });
        setArticle(doc);document.title=doc?.title || 'Documentation';})
      .catch(e=>{if(!c.signal.aborted){setArticle(null);setTree([]);setResults([]);setQuery('');setNext(null);setError(e.message);document.title='Documentation';document.querySelector('meta[name=description]')?.remove()}}).finally(()=>{if(!c.signal.aborted)setLoading(false);});
    return ()=>c.abort();
  },[slug,generation]);
  useEffect(()=>{
    const c=new AbortController();setResults([]);setNext(null);
    const timer=window.setTimeout(()=>{if(query.trim())publicRequest<{articles:Entry[];next:string|null}>('/docs/search?q='+encodeURIComponent(query),'GET',undefined,c.signal)
      .then(r=>{if(!c.signal.aborted){setResults(r.articles);setNext(r.next);}}).catch(e=>{if(!c.signal.aborted){setError(e.message);setTree([]);setArticle(null);setNext(null);document.title='Documentation';}});},180);
    return ()=>{clearTimeout(timer);c.abort();more.current?.abort();};
  },[query,slug,generation]);
  const link=(r:Entry)=><a href={articleHref(r.slug)} aria-current={r.slug===slug?'page':undefined}>{r.title}</a>;
  function navigation(parent:string|null):React.ReactNode{
    const rows=tree.filter(r=>r.parentId===parent);
    return rows.length?<ul>{rows.map(r=><li key={r.id}>{link(r)}{navigation(r.id)}</li>)}</ul>:null;
  }
  const ancestors:Entry[]=[];
  let current=tree.find(row=>row.slug===slug);
  while(current?.parentId){
    const parent=tree.find(row=>row.id===current?.parentId);
    if(!parent || ancestors.includes(parent))break;
    ancestors.unshift(parent);current=parent;
  }
  const at=tree.findIndex(r=>r.slug===slug);
  const headings=outline(article?.body || '');
  const hasOutline=!!article && headings.length>1;
  if(initial&&loading)return null;
  return <><a className="skip-link" href="#article">Skip to article</a>
    {!slug&&<section className="doc-hero"><span>Knowledge base</span><h1>{sections.includes('welcome')&&welcome||'How can we help?'}</h1>
      <label className="community-portal-preview__search">Search documentation<input type="search" placeholder="Find an article…" value={query} onChange={e=>setQuery(e.target.value)}/></label></section>}
    {slug && <div className="doc-mobile-toggle"><ActionIconButton icon={mobileOpen?PanelLeftClose:PanelLeftOpen}
      title={mobileOpen?'Close navigation':'Browse articles'} onClick={()=>showMobile(!mobileOpen)}/>{mobileOpen?'Close navigation':'Browse articles'}</div>}
    <div className={'reader'+(!slug?' reader-home':' reader-article')+(hasOutline?' has-outline':'')+(collapsed?' tree-closed':'')+(mobileOpen?' tree-open':'')}>
      {(slug||tree.length>0||query) && <nav aria-label="Articles" className="doc-tree">{slug?<label>Search documentation<input type="search" placeholder="Find an article…" value={query} onChange={e=>setQuery(e.target.value)}/></label>:<h2>{query?'Search results':'Browse topics'}</h2>}
      {query.trim()?<><ul>{results.map(r=><li key={r.id}>{link(r)}</li>)}</ul>{!results.length && <p>No matching articles.</p>}
      {next && <button onClick={async()=>{more.current?.abort();const c=new AbortController();more.current=c;try{const r=await publicRequest<{articles:Entry[];next:string|null}>('/docs/search?q='+encodeURIComponent(query)+'&cursor='+encodeURIComponent(next),'GET',undefined,c.signal);if(c.signal.aborted)return;setResults([...results,...r.articles]);setNext(r.next);}catch(e){if(!c.signal.aborted)setError((e as Error).message);}}}>More results</button>}</>:navigation(null)}</nav>}
      <article id="article" aria-busy={loading} tabIndex={-1}>{error?<p role="alert">{error}</p>:loading&&!article?<div className="reader-skeleton" role="status" aria-label="Loading article"><i/><i/><i/><i/></div>:article?
        <><nav aria-label="Breadcrumb"><ActionIconButton className="doc-toggle" icon={collapsed?PanelLeftOpen:PanelLeftClose} title={collapsed?'Show articles':'Hide articles'} onClick={()=>collapse(!collapsed)}/><a href={homeUrl}>Documentation</a>{ancestors.map(parent=>
          <span key={parent.id}> / {link(parent)}</span>)}</nav><h1>{article.title}</h1><PublishedArticle body={article.body} headings={headings} api={publicApi}
          articleBase={spaceKind==='docs'?basePath+'/articles/':(basePath||'')+'/docs/'}/><nav className="article-pagination" aria-label="Adjacent articles">
          {at>0&&<div>Previous<br/>{link(tree[at-1])}</div>}{at>=0&&tree[at+1]&&<div>Next<br/>{link(tree[at+1])}</div>}</nav></>:
        <>{sections.includes('articles')&&<><h2>Published articles</h2>
        <div className="article-list">{(query.trim()?results:tree).map(row=><a key={row.id} href={articleHref(row.slug)}>{row.title}<span aria-hidden="true">↗</span></a>)}</div></>}
        {!tree.length&&<p>Documentation is coming soon. Please check back later.</p>}</>}</article>
      {hasOutline && <aside aria-label="On this page"><h2>On this page</h2>
        {headings.map(h=><a key={h.line} style={{paddingLeft:Math.max(0,h.level-2)*12}} href={'#section-'+h.line}>{h.title}</a>)}</aside>}
    </div></>;
}
