import {curatedIcon} from '../../../shared/components/curatedIcons';
import {ArrowLeft, ArrowRight} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {PublicError, basePath, portalRoute, portalRouteFromPath, publicRequest} from './client';
import RequestWorkspace, {Failure, SearchBox, modified} from './RequestWorkspace';
import CommentRichTextComposer, {type CommentRichTextComposerHandle} from '../../../shared/rich-document/composer/CommentRichTextComposer';

type Org={id:string;brandName:string;sharingDefault:string};
type Field={key:string;label:string;help:string|null;required:boolean;type:string;options:{key:string;label:string}[]};
type Type={slug:string;name:string;icon:string;description:string;groups:{id:string;name:string;icon:string;description:string}[];offerings:{id:string;name:string;description:string;choices:{key:string;name:string;kind:string}[];help:{kind:string;title:string;slug:string}[]}[];fields:Field[];version:number;revision:number};
export type Summary={ref:string;key:string;type:string;typeIcon?:string;title:string;visibility:string;status:string;statusCategory?:string;statusColor?:string|null;updatedAt:string;createdAt:string;offering:string|null;reporter?:{name:string;email:string}};
type Desk={docsSlug?:string;organization:{id:string;name:string;sharingDefault:string;hasLogo:boolean};types:Type[];articles:{title:string;slug:string}[];requests:Summary[];counts:Record<string,number>;next:string|null};
export type Detail=Summary&{transitions:{id:string;label:string}[];messages:{id:string;authorKind:string;body:string;createdAt:string}[];messagesNext?:string|null;answers:{role?:string;label:string;value:string}[]};
function RequestForm({type:initial,base,back,audience,articleBase}:{articleBase:string;type:Type;base:string;back:()=>void;audience:string}){
  const [type,setType]=useState(initial);
  const [unavailable,setUnavailable]=useState(false);
  const [selection,setSelection]=useState('');
  const offering=type.offerings.find(o=>o.id===selection);
  const [key]=useState(()=>crypto.randomUUID()),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [rich,setRich]=useState<Record<string,string>>({});
  const composers=useRef<Record<string,CommentRichTextComposerHandle|null>>({});
  const dirty=useRef(false);
  const warn=useCallback((e:BeforeUnloadEvent)=>{if(dirty.current){e.preventDefault();e.returnValue=''}},[]);
  useEffect(()=>{window.addEventListener('beforeunload',warn);return ()=>window.removeEventListener('beforeunload',warn)},[warn]);
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;
    const form=new FormData(event.currentTarget),values:Record<string,unknown>={};
    for(const f of type.fields){
      if(f.type==='MULTI_SELECT'){const selected=form.getAll(f.key);if(selected.length)values[f.key]=selected;}
      else if(f.type==='TOGGLE')values[f.key]=form.has(f.key);
      else if(f.type==='TEXTAREA'){
        const value=((await composers.current[f.key]?.flushMarkdown())??rich[f.key]??'').trim();
        if(f.required&&!value){setError(f.label+' is required');return}
        if(value)values[f.key]=value;
      }
      else if(form.get(f.key)!=='')values[f.key]=form.get(f.key);
    }
    setBusy(true);setError('');
    try{const r=await publicRequest<{ref:string}>(base+'/requests','POST',{typeSlug:type.slug,configVersion:type.version,bindingRevision:type.revision,values,visibility:form.get('audience'),offeringId:selection||undefined,choices:form.getAll('choice').filter(Boolean)},undefined,key);
      window.removeEventListener('beforeunload',warn); location.replace(basePath+'/requests/'+r.ref);}
    catch(e){
      if(e instanceof PublicError && e.status===409) {
        try {
          const fresh=(await publicRequest<Desk>(base)).types.find(t=>t.slug===type.slug);
          if(!fresh){
            setUnavailable(true);
            setError('This request type is no longer available. Return to request types to choose another.');
          }else if(fresh.revision!==type.revision || fresh.version!==type.version){
            const changed=[...type.fields,...fresh.fields].filter(f=>{
              const before=type.fields.find(a=>a.key===f.key),after=fresh.fields.find(a=>a.key===f.key);
              return JSON.stringify(before)!==JSON.stringify(after);
            });
            const labels=[...new Set(changed.map(f=>f.label))].join(', ');
            if(!fresh.offerings.some(o=>o.id===selection))setSelection('');
            setType(fresh);
            setError((labels?'Updated fields include '+labels+'.':'The request settings changed.')+
              ' Review your answers and submit again to confirm.');
          }else setError(e.message);
        }catch{setError(e.message);}
      }else setError((e as Error).message);
    }finally{setBusy(false);}
  }
  return <form className="request-form" onChange={e=>{dirty.current=true;e.currentTarget.dataset.dirty='true'}} onSubmit={submit}>
    <button className="back-link" type="button" onClick={back}><ArrowLeft size={16}/>Back to request types</button>
    <h2><RequestIcon name={type.icon}/>{type.name}</h2>{type.description&&<p>{type.description}</p>}
    {type.offerings.length>0 && <label>Offering<select name="offering" value={selection} onChange={e=>setSelection(e.target.value)}><option value="">General request</option>{type.offerings.map(o=><option key={o.id} value={o.id}>{o.name} — {o.description}</option>)}</select></label>}
    {offering && <section key={offering.id}><p>{offering.description}</p>{['Version','Component'].map(kind=>{
      const choices=offering.choices.filter(c=>c.kind===kind);
      return !!choices.length && <label key={kind}>{kind}<select name="choice"><option value="">Unspecified</option>{choices.map(c=><option value={c.key} key={c.key}>{c.name}</option>)}</select></label>;
    })}{offering.help.map(a=><p key={a.slug}>{a.kind==='KNOWN_ISSUE'?'Known issue':'Guide'} · <a href={articleBase+a.slug} target="_blank" rel="noreferrer">{a.title}</a></p>)}
      {!!offering.help.length && <h2>Still need help?</h2>}</section>}
    {type.fields.map(f=>f.type==='TEXTAREA'?<div key={f.key+'-'+f.type} className="request-rich-field">
      <span>{f.label}{f.required?' *':''}</span>
      <CommentRichTextComposer ref={handle=>{composers.current[f.key]=handle}} initialMarkdown={rich[f.key]||''} onMarkdownChange={value=>{dirty.current=true;setRich(current=>({...current,[f.key]:value}))}}/>
      {f.help && <small>{f.help}</small>}
    </div>:<label key={f.key+'-'+f.type}>{f.label}{f.required?' *':''}{['SINGLE_SELECT','MULTI_SELECT'].includes(f.type)?
      <select name={f.key} required={f.required} multiple={f.type==='MULTI_SELECT'}>{f.type==='SINGLE_SELECT'&&<option value="">Select</option>}{f.options.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}</select>:
      <input name={f.key} type={f.type==='NUMBER'?'number':f.type==='DATE'?'date':f.type==='TOGGLE'?'checkbox':'text'} required={f.required && f.type!=='TOGGLE'} maxLength={12000}/>}
      {f.help && <small>{f.help}</small>}</label>)}
    <label>Who can see this request?<select name="audience" defaultValue={audience}><option value="OWN">Only me and support staff</option>{base!=='/orgs/me'&&<option value="ORGANIZATION">Members of this organisation and support staff</option>}</select></label>
    {error && <p role="alert">{error}</p>}<div className="desk-actions"><button type="button" disabled={busy} onClick={back}>Cancel</button><button type="submit" disabled={busy||unavailable}>{initial.revision!==type.revision?'Confirm and submit':'Submit request'}</button></div></form>;
}
function RequestIcon({name}:{name:string}){
  const Icon=curatedIcon(name);
  return <Icon size={19} aria-hidden="true"/>;
}

function useDeskRoute(){
  const [path,setPath]=useState(portalRoute);
  useEffect(()=>{
    const pop=()=>{
      if(document.querySelector('.request-form[data-dirty]')&&!confirm('Discard your unsent request?')){
        history.pushState(null,'',basePath+path);
        return;
      }
      setPath(portalRouteFromPath());
    };
    window.addEventListener('popstate',pop);
    return ()=>window.removeEventListener('popstate',pop);
  },[path]);
  return {path,go:(next:string,replace=false)=>{
    if(next===path)return;
    history[replace?'replaceState':'pushState'](null,'',basePath+next);
    setPath(next);
  }};
}

export default function Support({chart,welcome,sections=['welcome','help','report']}:{welcome?:string;sections?:string[];chart:string}){
  const {path,go}=useDeskRoute();
  const [, ,oid,section,key]=path.split('/');
  const legacy=path.startsWith('/o/');
  const [error,setError]=useState('');
  const [desk,setDesk]=useState<Desk>();
  const [article,setArticle]=useState<{title:string;body:string}>();
  const requests=path==='/requests'||path.startsWith('/requests/');
  const [group,setGroup]=useState(''),[query,setQuery]=useState('');
  const [selected,setSelected]=useState('');
  const panel=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(requests)return;
    const controller=new AbortController();
    const read=<T,>(url:string)=>publicRequest<T>(url,'GET',undefined,controller.signal);
    async function load(){
      setError('');
      const org=legacy?oid:(await read<{organizations:Org[]}>('/orgs')).organizations[0]?.id||'me';
      const base='/orgs/'+org;
      if(legacy&&section==='help'){
        setArticle(await read(base+'/help/'+key));return;
      }
      const fresh=await read<Desk>(base+'?catalogue=1');
      if(controller.signal.aborted)return;
      setDesk(fresh);
      if(legacy)go(section==='requests'?'/requests'+(key?'/'+key:''):section==='new'?'/new/'+key:'/',true);
    }
    void load().catch(e=>{if(!controller.signal.aborted)setError(e.message)});
    return ()=>controller.abort();
  },[requests,legacy,legacy?path:'']);
  useEffect(()=>{
    if(!desk||requests)return;
    if(path.startsWith('/new/')){
      panel.current?.focus({preventScroll:true});
      if(window.matchMedia('(max-width: 740px)').matches)window.scrollTo(0,0);
    }else if(selected)document.getElementById('type-'+selected)?.focus();
  },[path,desk]);
  if(requests)return <RequestWorkspace reference={path.split('/')[2]} go={go} chart={chart} report={sections.includes('report')}/>;
  if(error)return <Failure message={error}/>;
  if(legacy&&article)return <div className="desk-view"><a href={basePath||'/'}>Back to request types</a><h1>{article.title}</h1><p className="desk-text">{article.body}</p></div>;
  if(!desk)return <p role="status">Loading request types…</p>;
  const base='/orgs/'+desk.organization.id;
  const articleBase=desk.docsSlug?'/help/docs/'+desk.docsSlug+'/articles/':basePath+'/o/'+desk.organization.id+'/help/';
  const groups=Array.from(new Map(desk.types.flatMap(t=>t.groups.map(g=>[g.id,g] as const))).values());
  const items=desk.types.filter(t=>(!group||t.groups.some(g=>g.id===group))&&
    [t.name,t.description,...t.groups.map(g=>g.name),...t.offerings.map(o=>o.name+' '+o.description)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const type=desk.types.find(t=>t.slug===path.split('/')[2]);
  const form=path.startsWith('/new/');
  function choose(id:string){
    if(form&&!discard())return;
    setGroup(id);setQuery('');setSelected('');if(form)go('/',true);
  }
  function discard(){
    return !panel.current?.querySelector('form[data-dirty]')||confirm('Discard your unsent request?');
  }
  const back=()=>{if(discard()){if(selected){panel.current?.querySelector('form')?.removeAttribute('data-dirty');history.back()}else go('/',true)}};
  return <div className={'desk-view catalogue'+(form?' creating':'')}>
    <h1>Raise a request</h1>
    {welcome&&sections.includes('welcome')&&<p>{welcome}</p>}
    <div className="catalogue-columns">
      <aside aria-label="Request groups">
        <h2>Groups</h2>
        <div className="group-list">{[{id:'',name:'All groups',icon:'Layers',description:''},...groups].map(g=>
          <button key={g.id} aria-pressed={group===g.id} onClick={()=>choose(g.id)}>
            <RequestIcon name={g.icon}/><span><strong>{g.name}</strong>{g.description&&<small>{g.description}</small>}</span>
            <small>{g.id?desk.types.filter(t=>t.groups.some(row=>row.id===g.id)).length:desk.types.length}</small>
          </button>)}
        </div>
        <select aria-label="Request group" value={group} onChange={e=>choose(e.target.value)}><option value="">All groups</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
      </aside>
      <div className="catalogue-body" ref={panel} tabIndex={-1}>
        {form?type?<RequestForm key={type.slug} type={type} base={base} back={back} audience={desk.organization.sharingDefault} articleBase={articleBase}/>:
        <><button onClick={back}>Back to request types</button><p role="alert">This request type is unavailable.</p></>:<>
          <SearchBox value={query} onChange={setQuery} label="Search request types"/>
          <div className="type-list">{items.map(t=><a key={t.slug} id={'type-'+t.slug} href={basePath+'/new/'+t.slug} onClick={e=>{
            if(modified(e))return;e.preventDefault();setSelected(t.slug);go('/new/'+t.slug);
          }}><span className="type-icon"><RequestIcon name={t.icon}/></span>
            <span><strong>{t.name}</strong>{t.description&&<small>{t.description}</small>}</span><ArrowRight size={18}/>
          </a>)}</div>
          {!items.length&&(desk.types.length?<p>No matching request types. <button onClick={()=>choose('')}>Clear search</button></p>:<p>No request types are available yet.</p>)}
          {sections.includes('help')&&!!desk.articles.length&&<section className="desk-help"><h2>Help articles</h2>{desk.articles.map(a=><a key={a.slug} href={articleBase+a.slug}>{a.title}</a>)}</section>}
        </>}
      </div>
    </div>
  </div>;
}
