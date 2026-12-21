import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpDown, ChevronDown, ChevronUp, FilterX, Search, Send } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import SearchableSingleSelect from '../../../shared/components/SearchableSingleSelect';
import StatusTagSelector from '../../../shared/components/StatusTagSelector';
import ActivityTypeTagSelector from '../../../shared/components/ActivityTypeTagSelector';
import StatusLabel from '../../../shared/components/StatusLabel';
import { STATUS_CATEGORY_BAR_FILL } from '../../../shared/lib/statusCategory';
import CommentRichTextComposer, { type CommentRichTextComposerHandle } from '../../../shared/rich-document/composer/CommentRichTextComposer';
import CommentMarkdown from '../../../shared/rich-document/composer/CommentMarkdown';
import { basePath, publicRequest, PublicError } from './client';
import type { Summary, Detail } from './Support';
import RequestAttachments from './RequestAttachments';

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
type Page={requests:Summary[];next:string|null;types:{name:string;slug:string;icon?:string;color?:string}[];statuses:string[];counts:Record<string,number>};
type Selection={item:Detail;base:string};
type SortKey='request'|'type'|'status'|'reporter'|'created'|'updated';
const date=(s:string)=>new Date(s).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const requestPath=(ref:string)=>'/requests/'+encodeURIComponent(ref);
const statusTone:Record<string,string>={Open:STATUS_CATEGORY_BAR_FILL.TODO,'In progress':STATUS_CATEGORY_BAR_FILL.IN_PROGRESS,'Waiting for you':STATUS_CATEGORY_BAR_FILL.WAITING,Resolved:STATUS_CATEGORY_BAR_FILL.DONE,Cancelled:STATUS_CATEGORY_BAR_FILL.DONE,'In review':STATUS_CATEGORY_BAR_FILL.IN_PROGRESS};
function StatusChip({item}:{item:Pick<Summary,'status'|'statusCategory'|'statusColor'>}){
  return <StatusLabel statusName={item.status} statusCategory={item.statusCategory} color={item.statusColor} size="compact"/>;
}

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
  const [q,setQ]=useState(''),[scope,setScope]=useState('all'),[type,setType]=useState(''),[statuses,setStatuses]=useState<string[]>([]);
  const [sort,setSort]=useState<SortKey>('updated'),[dir,setDir]=useState<'asc'|'desc'>('desc');
  const [selection,setSelection]=useState<Selection>(),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  const [showList,setShowList]=useState(false);
  const tableScroll=useRef(0);
  const list=useRequests(new URLSearchParams({q,scope,type,status:statuses.join(','),sort,dir,report:report?'1':'0'}).toString());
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
  const clear=()=>{setQ('');setStatuses([]);setType('');setScope('all');setSort('updated');setDir('desc')};
  const filtered=!!(q||type||statuses.length||scope!=='all');
  const open=(r:Summary)=>(event:MouseEvent)=>{
    if(modified(event))return;
    event.preventDefault();
    if(!reference)tableScroll.current=window.scrollY;
    setShowList(false);go(requestPath(r.ref));
  };
  const search=<SearchBox label="Search requests" value={q} onChange={setQ}/>;
  const tableSearch=<div className="desk-filter"><span className="desk-filter-label">Search</span>
    <input type="search" aria-label="Search requests" placeholder="Search requests…" value={q} onChange={e=>setQ(e.target.value)}/>
  </div>;
  const scopeChoice=<div className="desk-select" aria-label="Show requests">
    <SearchableSingleSelect allowClear={false} value={scope} onChange={id=>{if(id)setScope(id)}}
      options={[{id:'all',label:'All visible'},{id:'mine',label:'Created by me'},{id:'shared',label:'Shared with organisation'}]}/>
  </div>;
  const footer=list.error?<Failure message={list.error}/>:list.loading?<p role="status">Loading requests…</p>:
    page?.next?<button className="load-more" ref={reference?list.more:undefined} onClick={list.next}>Load more</button>:
    !page?.requests.length?<div className="empty-list">{filtered?<><p>No matching requests.</p><ActionButton text="Reset filters" icon={FilterX} color="gray" onClick={clear}/></>:
      <><p>No requests yet.</p><a href={basePath||'/'}>Raise a request</a></>}</div>:null;
  const sortBy=(key:SortKey)=>()=>{
    if(sort===key)setDir(dir==='asc'?'desc':'asc');
    else {setSort(key);setDir(key==='request'||key==='type'||key==='reporter'?'asc':'desc')}
  };
  const heading=(key:SortKey,label:string)=><th>
    <button type="button" className="sort-head" onClick={sortBy(key)} aria-sort={sort===key?(dir==='asc'?'ascending':'descending'):'none'}>
      <span>{label}</span>
      {sort===key?(dir==='asc'?<ChevronUp size={14}/>:<ChevronDown size={14}/>):<ArrowUpDown size={14}/>}
    </button>
  </th>;
  if(!reference)return <div className="desk-view requests-table">
    <div className="request-tools"><h1>My requests</h1></div>
    <div className="desk-filters">{tableSearch}
      <div className="desk-filter"><span className="desk-filter-label">Show</span>{scopeChoice}</div>
      <div className="desk-filter"><span className="desk-filter-label">Statuses</span>
        <StatusTagSelector multiple allowClear placeholder="Any status" value={statuses} onChange={setStatuses}
          statuses={(page?.statuses||[]).map(id=>({key:id,name:id,category:id==='Open'?'TODO':id==='Waiting for you'?'WAITING':id==='Resolved'||id==='Cancelled'?'DONE':'IN_PROGRESS',color:statusTone[id]}))}/>
      </div>
      <div className="desk-filter"><span className="desk-filter-label">Types</span>
        <ActivityTypeTagSelector allowClear placeholder="Any type" value={type||null} onChange={key=>setType(key||'')}
          types={(page?.types||[]).map(t=>({key:t.slug,name:t.name,icon:t.icon,color:t.color}))}/>
      </div>
      {filtered&&<ActionButton text="Reset filters" icon={FilterX} color="gray" onClick={clear}/>}
    </div>
    {report&&page&&Object.keys(page.counts).length>0&&<div className="report">{Object.entries(page.counts).map(([label,count])=>
      <button key={label} aria-pressed={statuses.length===1&&statuses[0]===label} onClick={()=>setStatuses(statuses.length===1&&statuses[0]===label?[]:[label])}>{label} ({count}) {chart==='BARS'&&<meter value={count} max={Math.max(...Object.values(page.counts))}/>}</button>)}</div>}
    <div className="request-scroll"><table className="support-requests">
      <thead><tr>{heading('request','Request')}{heading('type','Type')}{heading('status','Status')}{heading('reporter','Reporter')}{heading('created','Created')}{heading('updated','Updated')}</tr></thead>
      <tbody>{page?.requests.map(r=><tr key={r.ref} onClick={open(r)}>
        <td><a onClick={e=>{e.stopPropagation();open(r)(e)}} href={basePath+requestPath(r.ref)}>{r.title}</a><small>{r.key||r.ref}</small></td>
        <td>{r.type}</td>
        <td><StatusChip item={r}/></td>
        <td className="reporter-cell"><strong>{r.reporter?.name||'—'}</strong><small>{r.reporter?.email||''}</small></td>
        <td>{date(r.createdAt)}</td>
        <td>{date(r.updatedAt)}</td>
      </tr>)}</tbody>
    </table>{footer}</div>
  </div>;
  const cards=page?.requests||[];
  const missing=selected&&!cards.some(r=>r.ref===reference);
  return <div className={'desk-view request-workspace'+(showList?' show-list':'')}>
    <aside className="desk-rail">
      <a className="back-link" href={basePath+'/requests'} onClick={e=>{if(!modified(e)){e.preventDefault();go('/requests')}}}><ArrowLeft size={15}/>My requests</a>
      {search}{scopeChoice}
      {filtered&&<ActionButton text="Reset filters" icon={FilterX} color="gray" onClick={clear}/>}
      <div className="request-cards">{(missing&&!filtered?[selected.item,...cards]:cards).map(r=>
        <a key={r.ref} aria-current={r.ref===reference?'page':undefined} href={basePath+requestPath(r.ref)} onClick={open(r)}>
          <strong>{r.title}</strong><small>{r.key||r.ref}</small>
          <span><StatusChip item={r}/><time>{date(r.updatedAt)}</time></span>
        </a>)}{footer}</div>
    </aside>
    <button className="toggle-list" onClick={()=>setShowList(!showList)}>{showList?<><ArrowRight size={15}/>Current request</>:<><ArrowLeft size={15}/>Requests</>}</button>
    {error||list.error?<Failure message={error||list.error}/>:selected?<Thread key={reference} {...selected} refresh={()=>{setRevision(v=>v+1);list.refresh()}}/>:<p role="status">Opening request…</p>}
  </div>;
}

function Thread({item,base,refresh}:Selection&{refresh:()=>void}){
  const [text,setText]=useState(''),[key,setKey]=useState(()=>crypto.randomUUID());
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [messages,setMessages]=useState(item.messages),[next,setNext]=useState(item.messagesNext||null),[loadingMore,setLoadingMore]=useState(false);
  const composer=useRef<CommentRichTextComposerHandle>(null);
  useEffect(()=>{setMessages(item.messages);setNext(item.messagesNext||null)},[item]);
  async function loadMore(){
    if(!next||loadingMore)return;
    setLoadingMore(true);
    try{
      const result=await publicRequest<{messages:Detail['messages'];next:string|null}>(base+requestPath(item.ref)+'/messages?cursor='+encodeURIComponent(next));
      setMessages(previous=>{
        const seen=new Set(previous.map(m=>m.id));
        return [...previous,...result.messages.filter(m=>!seen.has(m.id))];
      });
      setNext(result.next);
    }catch(e){setError((e as Error).message)}
    finally{setLoadingMore(false)}
  }
  async function submit(edgeId?:string){
    if(busy)return;
    const body=edgeId?text:((await composer.current?.flushMarkdown())??text).trim();
    if(!edgeId&&!body)return;
    setBusy(true);setError('');
    try{
      await publicRequest(base+requestPath(item.ref)+(edgeId?'/transitions':'/messages'),'POST',
        edgeId?{edgeId}:{body},undefined,edgeId?undefined:key);
      if(!edgeId){setText('');setKey(crypto.randomUUID())}
      refresh();
    }catch(e){setError((e as Error).message);if(e instanceof PublicError&&[401,403,404,409].includes(e.status))refresh()}
    finally{setBusy(false)}
  }
  const description=item.answers.find(a=>a.role==='DESCRIPTION'||(!a.role&&a.label==='Description'));
  const details=<><dl>
    <dt>Status</dt><dd><StatusChip item={item}/></dd>
    <dt>Request type</dt><dd>{item.type}</dd>
    <dt>Created</dt><dd>{date(item.createdAt)}</dd><dt>Updated</dt><dd>{date(item.updatedAt)}</dd>
    <dt>Visible to</dt><dd>{item.visibility==='ORGANIZATION'?'Organisation and support staff':'Requester and support staff'}</dd>
    {item.offering&&<><dt>Offering</dt><dd>{item.offering}</dd></>}
    {item.answers.filter(a=>a!==description&&a.role!=='SUMMARY'&&!(a.label==='Summary'&&a.value===item.title)).map((a,i)=>
      <div key={i}><dt>{a.label}</dt><dd><CommentMarkdown markdown={a.value}/></dd></div>)}
  </dl>
  {item.transitions.map(t=><button key={t.id} disabled={busy} onClick={()=>submit(t.id)}>Move to {t.label}</button>)}</>;
  return <>
    <article className="desk-thread">
      <small>{item.key||item.ref}</small><h1>{item.title}</h1>
      {description?.value&&<CommentMarkdown markdown={description.value}/>}
      <details className="mobile-details"><summary>Details</summary>{details}<RequestAttachments base={base} refId={item.ref} onError={setError}/></details>
      <form onSubmit={e=>{e.preventDefault();void submit()}}>
        <label>Reply</label>
        <CommentRichTextComposer key={key} ref={composer} initialMarkdown="" onMarkdownChange={setText}/>
        <div className="reply-actions"><ActionButton text="Send reply" icon={Send} color="black" type="submit" enabled={!busy&&!!text.trim()}/></div>
      </form>
      {error&&<p role="alert">{error}</p>}
      <div className="thread-messages">
        {!messages.length&&<p>Send a reply to add more information.</p>}
        {messages.map(m=><div key={m.id} className="desk-message">
          <strong>{m.authorKind==='AGENT'?'Support':'Customer'}</strong> <time>{new Date(m.createdAt).toLocaleString()}</time>
          <CommentMarkdown markdown={m.body}/>
        </div>)}
        {next&&<button type="button" className="see-more" disabled={loadingMore} onClick={()=>void loadMore()}><ChevronDown size={16}/>{loadingMore?'Loading…':'See More'}</button>}
      </div>
    </article>
    <div className="request-side">
      <aside className="request-details"><h2>Details</h2>{details}</aside>
      <RequestAttachments base={base} refId={item.ref} onError={setError}/>
    </div>
  </>;
}
