import PublishedArticle from '../../../shared/rich-document/reader/PublishedArticle';
import { useEffect, useState, useLayoutEffect } from 'react';
import { articleHref, basePath, homeUrl, portalRoute, portalRouteFromPath, publicApi, publicRequest, spaceKind } from './client';

type Entry={id:string;title:string;slug:string;parentId?:string|null};
type Article={slug:string;title:string;body:string;files:{id:string;name:string;image:boolean}[]};
export default function Reader({welcome,sections=['welcome','articles']}:{welcome?:string;sections?:string[]}){
  const [tree,setTree]=useState<Entry[]>([]),[article,setArticle]=useState<Article|null>(null);
  const [query,setQuery]=useState(''),[results,setResults]=useState<Entry[]>([]),[next,setNext]=useState<string|null>(null);
  const [error,setError]=useState(''),[loading,setLoading]=useState(true);
  const [route,setRoute]=useState(portalRoute);
  const [initial,setInitial]=useState(()=>!!document.getElementById('initial-article'));
  useLayoutEffect(()=>{
    if(!loading&&initial){document.getElementById('initial-article')?.remove();setInitial(false)}
  },[loading,initial]);
  useEffect(()=>{
    const pop=()=>setRoute(portalRouteFromPath());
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
    return ()=>{window.removeEventListener('popstate',pop);document.removeEventListener('click',open)};
  },[]);
  const slug=route.match(/^\/docs\/([a-z0-9-]+)$/)?.[1];
  useEffect(()=>{
    const c=new AbortController();
    setLoading(true);setError('');
    Promise.all([publicRequest<{articles:Entry[]}>('/docs/tree','GET',undefined,c.signal),slug?publicRequest<Article>('/docs/'+slug,'GET',undefined,c.signal):null])
      .then(([data,doc])=>{if(c.signal.aborted)return;if(doc && doc.slug!==slug){location.replace(articleHref(doc.slug));return;}setTree(data.articles);
        const canonical=document.querySelector<HTMLLinkElement>('link[rel=canonical]');
        if(canonical)canonical.href=location.origin+location.pathname;
        if(doc)requestAnimationFrame(()=>document.getElementById('article')?.focus());
        setArticle(doc);document.title=doc?.title || 'Documentation';})
      .catch(e=>{if(!c.signal.aborted){setArticle(null);setError(e.message)}}).finally(()=>{if(!c.signal.aborted)setLoading(false);});
    return ()=>c.abort();
  },[slug]);
  useEffect(()=>{
    const c=new AbortController();setResults([]);setNext(null);
    const timer=window.setTimeout(()=>{if(query.trim())publicRequest<{articles:Entry[];next:string|null}>('/docs/search?q='+encodeURIComponent(query),'GET',undefined,c.signal)
      .then(r=>{if(!c.signal.aborted){setResults(r.articles);setNext(r.next);}}).catch(e=>{if(!c.signal.aborted)setError(e.message);});},180);
    return ()=>{clearTimeout(timer);c.abort();};
  },[query]);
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
  const lines=article?.body.split('\n') || [];
  if(initial&&loading)return null;
  return <><a className="skip-link" href="#article">Skip to article</a>
    {!slug&&<section className="doc-hero"><span>Knowledge base</span><h1>{sections.includes('welcome')&&welcome||'How can we help?'}</h1>
      <label className="community-portal-preview__search">Search documentation<input type="search" placeholder="Find an article…" value={query} onChange={e=>setQuery(e.target.value)}/></label></section>}
    <div className={'reader'+(!slug?' reader-home':'')}><nav aria-label="Articles">{slug?<label>Search documentation<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>:<h2>{query?'Search results':'Browse topics'}</h2>}
      {query.trim()?<><ul>{results.map(r=><li key={r.id}>{link(r)}</li>)}</ul>{!results.length && <p>No matching articles.</p>}
      {next && <button onClick={async()=>{try{const r=await publicRequest<{articles:Entry[];next:string|null}>('/docs/search?q='+encodeURIComponent(query)+'&cursor='+encodeURIComponent(next));setResults([...results,...r.articles]);setNext(r.next);}catch(e){setError((e as Error).message);}}}>More results</button>}</>:navigation(null)}</nav>
      <article id="article" aria-busy={loading} tabIndex={-1}>{error?<p role="alert">{error}</p>:loading&&!article?<div className="reader-skeleton" role="status" aria-label="Loading article"><i/><i/><i/><i/></div>:article?
        <><nav aria-label="Breadcrumb"><a href={homeUrl}>Documentation</a>{ancestors.map(parent=>
          <span key={parent.id}> / {link(parent)}</span>)}</nav><h1>{article.title}</h1><PublishedArticle body={article.body} articleBase={spaceKind==='docs'?basePath+'/articles/':(basePath||'')+'/docs/'}/>{article.files.length>0 && <><h2>Downloads</h2><ul>{article.files.map(f=><li key={f.id}>{f.image && <figure><img loading="lazy" alt={f.name} style={{maxWidth:'100%'}} src={publicApi+'/assets/'+f.id+'/preview'}/></figure>}<a href={publicApi+'/assets/'+f.id}>{f.name}</a></li>)}</ul></>}<nav className="article-pagination" aria-label="Adjacent articles">
          {at>0&&<div>Previous<br/>{link(tree[at-1])}</div>}{at>=0&&tree[at+1]&&<div>Next<br/>{link(tree[at+1])}</div>}</nav></>:
        <>{sections.includes('articles')&&<><h2>Published articles</h2>
        <div className="article-list">{(query.trim()?results:tree).map(row=><a key={row.id} href={articleHref(row.slug)}>{row.title}<span aria-hidden="true">↗</span></a>)}</div></>}
        {!tree.length&&<p>No articles have been published.</p>}</>}</article>
      {article && <aside aria-label="On this page"><h2>On this page</h2>{lines.map((line,i)=>/^#{1,6}\s/.test(line)?<p key={i}><a href={'#section-'+i}>{line.replace(/^#+\s+/,'')}</a></p>:null)}</aside>}
    </div></>;
}
