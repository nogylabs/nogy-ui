import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import { ArrowUpRight } from 'lucide-react';
import {supportSections} from '../components/portal-layout';
import PublishedArticle from '../../../shared/rich-document/reader/PublishedArticle';
import { useEffect, useState } from 'react';
import { basePath, homeUrl, portalRoute, publicApi, publicRequest } from './client';

type Org={id:string;brandName:string;sharingDefault:string};
type Field={key:string;label:string;help:string|null;required:boolean;type:string;options:{key:string;label:string}[]};
type Type={slug:string;name:string;category:string;offerings:{id:string;name:string;description:string;choices:{key:string;name:string;kind:string}[];help:{kind:string;title:string;slug:string}[]}[];fields:Field[];version:number;revision:number};
type Summary={ref:string;title:string;visibility:string;status:string;updatedAt:string;createdAt:string;offering:string|null};
type Desk={organization:{name:string;sharingDefault:string;hasLogo:boolean};types:Type[];articles:{title:string;slug:string}[];requests:Summary[];counts:Record<string,number>;next:string|null};
type Detail=Summary&{transitions:{id:string;label:string}[];messages:{id:string;authorKind:string;body:string;createdAt:string}[];answers:{label:string;value:string}[]};
function RequestForm({type,base,home,audience}:{type:Type;base:string;home:string;audience:string}){
  const [selection,setSelection]=useState('');
  const offering=type.offerings.find(o=>o.id===selection);
  const [key]=useState(()=>crypto.randomUUID()),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;
    const form=new FormData(event.currentTarget),values:Record<string,unknown>={};
    for(const f of type.fields){
      if(f.type==='MULTI_SELECT'){const selected=form.getAll(f.key);if(selected.length)values[f.key]=selected;}
      else if(f.type==='TOGGLE')values[f.key]=form.has(f.key);
      else if(form.get(f.key)!=='')values[f.key]=form.get(f.key);
    }
    setBusy(true);
    try{const r=await publicRequest<{ref:string}>(base+'/requests','POST',{typeSlug:type.slug,configVersion:type.version,bindingRevision:type.revision,values,visibility:form.get('audience'),offeringId:selection||undefined,choices:form.getAll('choice').filter(Boolean)},undefined,key);
      location.assign(home+'/requests/'+r.ref);}
    catch(e){setError((e as Error).message);setBusy(false);}
  }
  return <form className="request-form" onSubmit={submit}><a href={home}>← All requests</a><h1>{type.name}</h1>
    {type.offerings.length>0 && <label>Offering<select name="offering" value={selection} onChange={e=>setSelection(e.target.value)}><option value="">General request</option>{type.offerings.map(o=><option key={o.id} value={o.id}>{o.name} — {o.description}</option>)}</select></label>}
    {offering && <section key={offering.id}><p>{offering.description}</p>{['Version','Component'].map(kind=>{
      const choices=offering.choices.filter(c=>c.kind===kind);
      return !!choices.length && <label key={kind}>{kind}<select name="choice"><option value="">Unspecified</option>{choices.map(c=><option value={c.key} key={c.key}>{c.name}</option>)}</select></label>;
    })}{offering.help.map(a=><p key={a.slug}>{a.kind==='KNOWN_ISSUE'?'Known issue':'Guide'} · <a href={home+'/help/'+a.slug} target="_blank" rel="noreferrer">{a.title}</a></p>)}
      {!!offering.help.length && <h2>Still need help?</h2>}</section>}
    {type.fields.map(f=><label key={f.key}>{f.label}{f.type==='TEXTAREA'?<textarea name={f.key} required={f.required} maxLength={12000}/>:['SINGLE_SELECT','MULTI_SELECT'].includes(f.type)?
      <select name={f.key} required={f.required} multiple={f.type==='MULTI_SELECT'}>{f.type==='SINGLE_SELECT'&&<option value="">Select</option>}{f.options.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}</select>:
      <input name={f.key} type={f.type==='NUMBER'?'number':f.type==='DATE'?'date':f.type==='TOGGLE'?'checkbox':'text'} required={f.required && f.type!=='TOGGLE'} maxLength={12000}/>}
      {f.help && <small>{f.help}</small>}</label>)}
    <label>Who can see this request?<select name="audience" defaultValue={audience}><option value="OWN">Only me and support staff</option>{base!=='/orgs/me'&&<option value="ORGANIZATION">Members of this organisation and support staff</option>}</select></label>
    {error && <p role="alert">{error}</p>}<button disabled={busy}>Submit request</button></form>;
}
function Conversation({item,base,reload}:{item:Detail;base:string;reload:()=>void}){
  const [body,setBody]=useState(''),[key,setKey]=useState(()=>crypto.randomUUID()),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function send(){
    setBusy(true);
    try{await publicRequest(base+'/requests/'+item.ref+'/messages','POST',{body},undefined,key);setBody('');setKey(crypto.randomUUID());reload();}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  return <section><h1>{item.title}</h1><p>{item.status} · {item.visibility==='ORGANIZATION'?'Shared with organisation':'Requester only'}</p>
    {item.transitions.length>0 && <fieldset><legend>Available actions</legend>{item.transitions.map(t=><button key={t.id} disabled={busy} onClick={async()=>{
      setBusy(true);setError('');
      try { await publicRequest(base+'/requests/'+item.ref+'/transitions','POST',{edgeId:t.id});reload(); }
      catch(e){setError((e as Error).message);reload();}finally{setBusy(false);}
    }}>Move to {t.label}</button>)}</fieldset>}
    {item.answers.map((a,i)=><p key={i}><strong>{a.label}</strong><br/>{a.value}</p>)}
    <h2>Conversation</h2><ol>{item.messages.map(m=><li key={m.id}><strong>{m.authorKind==='AGENT'?'Support':'Customer'}</strong> · {new Date(m.createdAt).toLocaleString()}<p>{m.body}</p></li>)}</ol>
    <form onSubmit={e=>{e.preventDefault();void send();}}><label>Reply<textarea required maxLength={12000} value={body} onChange={e=>setBody(e.target.value)}/></label>
      <button disabled={busy || !body.trim()}>Send reply</button></form>{error && <p role="alert">{error}</p>}</section>;
}
export default function Support({chart,welcome,sections=['welcome','help','report']}:{welcome?:string;sections?:string[];chart:string}){
  const [orgs,setOrgs]=useState<Org[]|null>(null),[desk,setDesk]=useState<Desk|null>(null),[item,setItem]=useState<Detail|null>(null),[article,setArticle]=useState<{title:string;body:string}|null>(null);
  const [scope,setScope]=useState('all'),[q,setQ]=useState(''),[status,setStatus]=useState(''),[error,setError]=useState(''),[load,setLoad]=useState(0);
  const [orgQuery,setOrgQuery]=useState(''),[orgCursor,setOrgCursor]=useState('');
  const [orgNext,setOrgNext]=useState<string|null>(null);
  const [,prefix,org='',section='',slug='']=portalRoute.split('/');
  const oid=prefix==='o'?org:'',home=basePath+'/o/'+oid,base='/orgs/'+oid;
  const [sort,setSort]=useState('updated'),[page,setPage]=useState<string[]>([]);
  const filter=new URLSearchParams({scope,q,status,sort}).toString();
  const params=filter+(page[0]===filter&&page.length>1?'&cursor='+encodeURIComponent(page[page.length-1]):'');
  useEffect(()=>{
    const c=new AbortController();
    const params=new URLSearchParams({q:orgQuery,cursor:orgCursor});
    const timer=window.setTimeout(()=>{
      publicRequest<{organizations:Org[];next:string|null}>('/orgs?'+params,'GET',undefined,c.signal).then(r=>{
        if(c.signal.aborted)return;
        setOrgs(r.organizations);setOrgNext(r.next);
        if(!oid && !orgQuery && !orgCursor && !r.next && r.organizations.length<=1)location.replace(basePath+'/o/'+(r.organizations[0]?.id||'me'));
      }).catch(e=>{if(!c.signal.aborted)setError(e.message);});
    },orgQuery?250:0);
    return ()=>{clearTimeout(timer);c.abort();};
  },[oid,orgQuery,orgCursor]);
  useEffect(()=>{
    if(!oid)return;
    const c=new AbortController();
    const timer=window.setTimeout(()=>{Promise.all([publicRequest<Desk>(base+'?'+params,'GET',undefined,c.signal),
      section==='requests'&&slug?publicRequest<Detail>(base+'/requests/'+slug,'GET',undefined,c.signal):null,
      section==='help'&&slug?publicRequest<{title:string;body:string}>(base+'/help/'+slug,'GET',undefined,c.signal):null])
      .then(([d,r,a])=>{if(!c.signal.aborted){setDesk(d);setItem(r);setArticle(a);setError('');}})
      .catch(e=>{if(!c.signal.aborted){setDesk(null);setItem(null);setArticle(null);setError(e.message);}});},120);
    return ()=>{c.abort();clearTimeout(timer);};
  },[base,oid,section,slug,params,load]);
  if(error)return <p role="alert">{error}</p>;
  if(!orgs)return <p role="status">Loading support…</p>;
  if(!oid)return <section><h1>Choose who to request support for</h1><a href={basePath+'/o/me'}>Personal requests</a>
    <label>Search your organisations<input type="search" value={orgQuery} onChange={e=>{
      setOrgQuery(e.target.value);setOrgCursor('');setOrgNext(null);setOrgs([]);
    }}/></label>
    {!orgs.length && <p>{orgQuery?'No matching organisations.':'Your account has no active organisation memberships.'}</p>}
    <ul>{orgs.map(o=><li key={o.id}><a href={basePath+'/o/'+o.id}>{o.brandName}</a></li>)}</ul>
    {orgCursor && <button onClick={()=>setOrgCursor('')}>First page</button>}
    {orgNext && <button onClick={()=>setOrgCursor(orgNext)}>Next page</button>}</section>;
  if(!desk)return <p role="status">Loading organisation…</p>;
  const type=desk.types.find(t=>t.slug===slug);
  return <><nav aria-label="Organisation">{desk.organization.hasLogo&&<img className="org-logo" alt="" src={publicApi+base+'/logo'}/>}<a href={home}>{desk.organization.name}</a>{oid!=='me'&&<> · <a href={basePath+'/o/me'}>Personal requests</a></>}{(orgs.length>1||(oid==='me'&&orgs.length>0))&&<> · <a href={homeUrl}>Switch organisation</a></>}</nav>
    {section==='new'?type?<RequestForm type={type} base={base} home={home} audience={desk.organization.sharingDefault}/>:<p>Request type unavailable.</p>:
      item?<Conversation item={item} base={base} reload={()=>setLoad(n=>n+1)}/>:article?<article><h1>{article.title}</h1><PublishedArticle body={article.body} articleBase={home+'/help/'}/></article>:
      <><h1>{oid==='me'?'Personal':desk.organization.name} support</h1>
        {supportSections(sections).map(k=><section key={k} className="support-module">
          {k==='table'&&<>
            <div className="request-tools"><h2>Requests</h2>
              <SegmentedTabs aria-label="Request order" value={sort}
                items={[{value:'updated',label:'Updated'},{value:'created',label:'Created'}]}
                onChange={value=>{setSort(value);setPage([])}}/>
            </div>
            <div className="request-scroll"><table className="support-requests">
              <thead><tr><th>Request</th><th>Status</th><th>{sort==='created'?'Created':'Updated'}</th></tr></thead>
              <tbody>{desk.requests.map(r=><tr key={r.ref}>
                <td><a href={home+'/requests/'+r.ref}>{r.title}</a></td><td><span className="request-status">{r.status}</span></td>
                <td>{new Date(sort==='created'?r.createdAt:r.updatedAt).toLocaleDateString()}</td>
              </tr>)}</tbody>
            </table></div>
            {!desk.requests.length&&<p>No matching requests.</p>}
            {page[0]===filter&&page.length>1&&<button onClick={()=>setPage(page.slice(0,-1))}>Previous</button>}
            {desk.next&&<button onClick={()=>setPage([...(page[0]===filter?page:[filter]),desk.next!])}>Next 20</button>}
          </>}
          {k==='new'&&<>
        <h2>New request</h2>{desk.types.length?<div className="request-groups">{Array.from(new Set(desk.types.map(t=>t.category))).map(group=><section key={group}><h3>{group}</h3>
        <ul className="request-types">{desk.types.filter(t=>t.category===group).map(t=><li key={t.slug}><a href={home+'/new/'+t.slug}>{t.name}<ArrowUpRight size={18} aria-hidden="true"/></a></li>)}</ul></section>)}</div>:<p>No request types are available.</p>}
          </>}
          {k==='search'&&<>
        <label>Search requests, offerings and help<input type="search" value={q} onChange={e=>setQ(e.target.value)}/></label>

        {q.trim() && <section><h2>Products and services</h2><ul>{desk.types.flatMap(t=>t.offerings
          .filter(o=>(o.name+' '+o.description).toLowerCase().includes(q.trim().toLowerCase()))
          .map(o=><li key={t.slug+o.id}><a href={home+'/new/'+t.slug}>{o.name} · {t.name}</a></li>))}</ul></section>}
          </>}
          {k==='mine'&&<>
        <div className="request-tools">
          <h2>My requests</h2>
          <SegmentedTabs aria-label="Show" value={scope}
            items={[{value:'all',label:'All visible'},{value:'mine',label:'Created by me'},
              ...(oid!=='me'?[{value:'shared',label:'Shared with organisation'}]:[])]}
            onChange={value=>{setScope(value);setPage([])}}/>
        </div>

          </>}
        {k==='welcome' && welcome && <p>{welcome}</p>}{k==='help' && (desk.articles.length>0 && <section><h2>Help articles</h2><ul>{desk.articles.map(a=><li key={a.slug}><a href={home+'/help/'+a.slug}>{a.title}</a></li>)}</ul></section>)}{k==='report' && (<div className="report"><button aria-pressed={!status} onClick={()=>setStatus('')}>All statuses</button>{Object.entries(desk.counts).map(([k,count])=><button key={k} aria-pressed={status===k} onClick={()=>setStatus(k)}>{k} ({count}) {chart==='BARS' && <meter aria-label={k} value={count} max={Math.max(1,...Object.values(desk.counts))}/>}</button>)}</div>)}
        </section>)}</>}
    </>;
}
