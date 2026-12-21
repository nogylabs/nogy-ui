import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ArrowLeft, ArrowRight, Search, Send } from 'lucide-react';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import { basePath, publicRequest, PublicError } from './client';
import type { Summary, Detail } from './Support';

export function modified(e:MouseEvent){
  return e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0;
}
export function Failure({message}:{message:string}){
  return <div role="alert"><p>{message}</p><button onClick={()=>location.reload()}>Try again</button> <a href="/help/support">Back to support</a></div>;
}
export function SearchBox({value,onChange,label}:{value:string;onChange:(s:string)=>void;label:string}){
  return <label className="desk-search"><Search size={17} aria-hidden="true"/>
    <input type="search" aria-label={label} placeholder={label} value={value} onChange={e=>onChange(e.target.value)}/>
  </label>;
}
type Page={requests:Summary[];next:string|null;types:{name:string;slug:string}[];statuses:string[];counts:Record<string,number>};
type Selection={item:Detail;base:string};
const date=(s:string)=>new Date(s).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const requestPath=(ref:string)=>'/requests/'+encodeURIComponent(ref);

function useRequests(query:string){
  const [page,setPage]=useState<Page>(),[cursor,setCursor]=useState(''),[loading,setLoading]=useState(true);
  const [error,setError]=useState(''),[version,setVersion]=useState(0);
  const more=useRef<HTMLButtonElement>(null);
  const last=useRef(query);
  useEffect(()=>{
    const reset=last.current!==query;
    last.current=query;
    if(reset){setPage(undefined);if(cursor){setCursor('');return}}
    const controller=new AbortController();
    setLoading(true);setError('');
    const timer=setTimeout(()=>{
      void publicRequest<Page>('/requests?'+query+(cursor?'&cursor='+encodeURIComponent(cursor):''),'GET',undefined,controller.signal)
        .then(result=>{
          if(controller.signal.aborted)return;
          setPage(previous=>{
            if(!previous||!cursor)return result;
            const items=new Map(previous.requests.map(r=>[r.ref,r]));
            result.requests.forEach(row=>items.set(row.ref,row));
            return {...result,requests:[...items.values()]};
          });
        }).catch(e=>{if(!controller.signal.aborted){setPage(undefined);setError(e.message)}})
        .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
    },reset?200:0);
    return ()=>{clearTimeout(timer);controller.abort()};
  },[query,cursor,version]);
  const next=page?.next;
  useEffect(()=>{
    if(!next||loading||!more.current||!window.IntersectionObserver)return;
    const observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting)setCursor(next)},{rootMargin:'100px'});
    observer.observe(more.current);
    return ()=>observer.disconnect();
  },[next,loading]);
  return {page,more,loading,error,next:()=>setCursor(next||''),refresh:()=>{setCursor('');setVersion(v=>v+1)}};
}

export default function RequestWorkspace({reference,go,report,chart}:{
  reference?:string;go:(path:string)=>void;report:boolean;chart:string;
}){
  const [q,setQ]=useState(''),[scope,setScope]=useState('all'),[type,setType]=useState(''),[status,setStatus]=useState(''),[sort,setSort]=useState('updated');
  const [selection,setSelection]=useState<Selection>(),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  const [showList,setShowList]=useState(false);
  const tableScroll=useRef(0);
  const list=useRequests(new URLSearchParams({q,scope,type,status,sort,report:report?'1':'0'}).toString());
  const page=list.page;
  const selected=selection?.item.ref===reference?selection:undefined;
  useEffect(()=>{
    setShowList(false);
    if(!reference){setSelection(undefined);window.scrollTo(0,tableScroll.current);return}
    if(window.matchMedia('(max-width:740px)').matches)window.scrollTo(0,0);
    const controller=new AbortController();
    setError('');
    async function read(){
      const get=<T,>(path:string)=>publicRequest<T>(path,'GET',undefined,controller.signal);
      const {oid}=await get<{oid:string}>(requestPath(reference!));
      const base='/orgs/'+oid;
      const item=await get<Detail>(base+requestPath(reference!));
      if(!controller.signal.aborted)setSelection({base,item});
    }
    void read().catch(e=>{
      if(controller.signal.aborted)return;
      setSelection(undefined);setError(e.message);
      if(e instanceof PublicError && [401,403,404].includes(e.status))list.refresh();
    });
    return ()=>controller.abort();
  },[reference,revision]);
  useEffect(()=>{
    function resume(){
      if(document.hidden)return;
      setRevision(n=>n+1);list.refresh();
    }
    document.addEventListener('visibilitychange',resume);
    return ()=>document.removeEventListener('visibilitychange',resume);
  },[]);
  const clear=()=>{setQ('');setStatus('');setType('');setScope('all');setSort('updated')};
  const filtered=!!(q||type||status||scope!=='all');
  const open=(r:Summary)=>(event:MouseEvent)=>{
    if(modified(event))return;
    event.preventDefault();
    if(!reference)tableScroll.current=window.scrollY;
    setShowList(false);go(requestPath(r.ref));
  };
  const search=<SearchBox label="Search requests" value={q} onChange={setQ}/>;
  const scopeChoice=<select aria-label="Show requests" value={scope} onChange={e=>setScope(e.target.value)}>
    <option value="all">All visible</option><option value="mine">Created by me</option><option value="shared">Shared with organisation</option>
  </select>;
  const footer=list.error?<Failure message={list.error}/>:list.loading?<p role="status">Loading requests…</p>:
    page?.next?<button className="load-more" ref={reference?list.more:undefined} onClick={list.next}>Load more</button>:
    !page?.requests.length?<div className="empty-list">{filtered?<><p>No matching requests.</p><button onClick={clear}>Clear filters</button></>:
      <><p>No requests yet.</p><a href={basePath||'/'}>Raise a request</a></>}</div>:null;
  if(!reference)return <div className="desk-view requests-table">
    <div className="request-tools"><h1>My requests</h1><SegmentedTabs aria-label="Sort requests" value={sort}
      items={[{value:'updated',label:'Updated'},{value:'created',label:'Created'}]} onChange={setSort}/></div>
    <div className="desk-filters">{search}{scopeChoice}
      <select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>
        {page?.statuses.map(s=><option value={s} key={s}>{s}</option>)}</select>
      <select aria-label="Request type" value={type} onChange={e=>setType(e.target.value)}><option value="">All types</option>
        {page?.types.map(t=><option value={t.slug} key={t.slug}>{t.name}</option>)}</select>
      {filtered&&<button onClick={clear}>Clear filters</button>}
    </div>
    {report&&page&&Object.keys(page.counts).length>0&&<div className="report">{Object.entries(page.counts).map(([label,count])=>
      <button key={label} aria-pressed={label===status} onClick={()=>setStatus(label===status?'':label)}>{label} ({count}) {chart==='BARS'&&<meter value={count} max={Math.max(...Object.values(page.counts))}/>}</button>)}</div>}
    <div className="request-scroll"><table className="support-requests">
      <thead><tr><th>Request</th><th>Type</th><th>Status</th><th>{sort==='created'?'Created':'Updated'}</th></tr></thead>
      <tbody>{page?.requests.map(r=><tr key={r.ref} onClick={open(r)}>
        <td><a onClick={e=>{e.stopPropagation();open(r)(e)}} href={basePath+requestPath(r.ref)}>{r.title}</a><small>{r.ref}</small></td><td>{r.type}</td>
        <td><span className="request-status">{r.status}</span></td><td>{date(sort==='created'?r.createdAt:r.updatedAt)}</td>
      </tr>)}</tbody>
    </table>{footer}</div>
  </div>;
  const cards=page?.requests||[];
  const missing=selected&&!cards.some(r=>r.ref===reference);
  return <div className={'desk-view request-workspace'+(showList?' show-list':'')}>
    <aside className="desk-rail">
      <a className="back-link" href={basePath+'/requests'} onClick={e=>{if(!modified(e)){e.preventDefault();go('/requests')}}}><ArrowLeft size={15}/>My requests</a>
      {search}{scopeChoice}
      {filtered&&<button onClick={clear}>Clear filters</button>}
      <div className="request-cards">{(missing&&!filtered?[selected.item,...cards]:cards).map(r=>
        <a key={r.ref} aria-current={r.ref===reference?'page':undefined} href={basePath+requestPath(r.ref)} onClick={open(r)}>
          <strong>{r.title}</strong><small>{r.ref}</small>
          <span><span className="request-status">{r.status}</span><time>{date(r.updatedAt)}</time></span>
        </a>)}{footer}</div>
    </aside>
    <button className="toggle-list" onClick={()=>setShowList(!showList)}>{showList?<><ArrowRight size={15}/>Current request</>:<><ArrowLeft size={15}/>Requests</>}</button>
    {error||list.error?<Failure message={error||list.error}/>:selected?<Thread key={reference} {...selected} refresh={()=>{setRevision(v=>v+1);list.refresh()}}/>:<p role="status">Opening request…</p>}
  </div>;
}

function Thread({item,base,refresh}:Selection&{refresh:()=>void}){
  const [text,setText]=useState(''),[key,setKey]=useState(()=>crypto.randomUUID());
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(edgeId?:string){
    if(busy)return;
    setBusy(true);setError('');
    try{
      await publicRequest(base+requestPath(item.ref)+(edgeId?'/transitions':'/messages'),'POST',
        edgeId?{edgeId}:{body:text},undefined,edgeId?undefined:key);
      if(!edgeId){setText('');setKey(crypto.randomUUID())}
      refresh();
    }catch(e){setError((e as Error).message);if(e instanceof PublicError&&[401,403,404,409].includes(e.status))refresh()}
    finally{setBusy(false)}
  }
  const description=item.answers.find(a=>a.role==='DESCRIPTION'||(!a.role&&a.label==='Description'));
  const details=<><dl>
    <dt>Status</dt><dd><span className="request-status">{item.status}</span></dd>
    <dt>Request type</dt><dd>{item.type}</dd>
    <dt>Created</dt><dd>{date(item.createdAt)}</dd><dt>Updated</dt><dd>{date(item.updatedAt)}</dd>
    <dt>Visible to</dt><dd>{item.visibility==='ORGANIZATION'?'Organisation and support staff':'Requester and support staff'}</dd>
    {item.offering&&<><dt>Offering</dt><dd>{item.offering}</dd></>}
    {item.answers.filter(a=>a!==description&&a.role!=='SUMMARY'&&!(a.label==='Summary'&&a.value===item.title)).map((a,i)=>
      <div key={i}><dt>{a.label}</dt><dd className="desk-text">{a.value}</dd></div>)}
  </dl>
  {item.transitions.map(t=><button key={t.id} disabled={busy} onClick={()=>submit(t.id)}>Move to {t.label}</button>)}</>;
  return <>
    <article className="desk-thread">
      <small>{item.ref}</small><h1>{item.title}</h1>
      {description?.value&&<p className="desk-text">{description.value}</p>}
      <details className="mobile-details"><summary>Details</summary>{details}</details>
      <h2>Conversation</h2>
      {!item.messages.length&&<p>Send a reply to add more information.</p>}
      {item.messages.map(m=><div key={m.id} className="desk-message">
        <strong>{m.authorKind==='AGENT'?'Support':'Customer'}</strong> <time>{new Date(m.createdAt).toLocaleString()}</time>
        <p className="desk-text">{m.body}</p>
      </div>)}
      <form onSubmit={e=>{e.preventDefault();void submit()}}>
        <label>Reply<textarea maxLength={10000} value={text} required onChange={e=>setText(e.target.value)} placeholder="Write a reply…"/></label>
        <button type="submit" disabled={busy||!text.trim()}><Send size={15}/>Send reply</button>
      </form>
      {error&&<p role="alert">{error}</p>}
    </article>
    <aside className="request-details"><h2>Details</h2>{details}</aside>
  </>;
}
