import {useRef} from 'react';
import {RefreshCw,Search} from 'lucide-react';
import SettingsHeader from '../../../shared/components/settings/SettingsHeader';
import RecordTable,{tableHeaderRowStyle,tableHeaderStyle,tableRowStyle,tableCellStyle,statusBadgeStyle} from '../../../shared/components/RecordTable';
import SearchableSingleSelect from '../../../shared/components/SearchableSingleSelect';
import {showConfirm} from '../../../shared/components/notice';
import { useWorkspaceCapabilities } from '../../../shared/capabilities/useWorkspaceCapabilities';
import { useEffect, useState } from 'react';
import { Link,useParams } from 'react-router-dom';
import { portalRequest, errorMessage } from '../api/management';
import ActionButton from '../../../shared/components/ActionButton';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import './settings.css';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

type Clock={endedAt:string|null;calendar:string;number:number;remaining:number;startedAt:string;id:string;field:string;state:string;dueAt:string|null;breachedAt:string|null;notices:{kind:string}[]};
type RequestRow={activityId:string;updatedAt:string;requestType:string;requester:string;assignee:string;portalId:string;ref:string;activityKey:string;title:string;organization:string;status:string;mine:boolean;unassigned:boolean;clocks:Clock[]};
type Thread={messages:{audience:string;body:string;authorKind:string;createdAt:string}[];answers:{label:string;value:string}[]};
type Board={id:string;name:string;portalId?:string;filter:string;sort:string;columns:string[];requestTypeIds?:string[];dataSource?:unknown};
type Result={requests:RequestRow[];next:string|null;setup?:string;counts:Record<string,number>};
type Props={board?:Board;renderActivity:(id:string,content:React.ReactNode,close:()=>Promise<boolean>)=>React.ReactNode};
type Audience='INTERNAL'|'PUBLIC';
export default function AgentQueue({board,renderActivity}:Props){
  const {portalId:routePortal}=useParams();
  const {workspaceId}=useWorkspaceRouteIds();
  const {caps}=useWorkspaceCapabilities(workspaceId);
  const portalId=board?.portalId||routePortal;
  const root='/api/workspaces/'+workspaceId+'/portals/';
  const [filter,setFilter]=useState(board?.filter||'All'),[sort,setSort]=useState(board?.sort||'Newest');
  const [columns,setColumns]=useState(board?.columns||['Organisation','Status','SLAs']);
  const [input,setInput]=useState(''),[search,setSearch]=useState('');
  const [load,setLoad]=useState(0),[cursor,setCursor]=useState('');
  const [result,setResult]=useState<Result>(),[loading,setLoading]=useState(true);
  const [error,setError]=useState(''),[status,setStatus]=useState('');
  const [selected,setSelected]=useState<RequestRow>();
  const [draft,writeDraft]=useState('');
  const [sending,setSending]=useState(false);
  const initial=useRef(new URLSearchParams(location.search).get('request'));
  const filters=['All',...(portalId?[]:['Open','Waiting for customer']),'Mine','Unassigned','At risk','Breached'];
  const endpoint=portalId?root+portalId+'/queue':root+'workspace-queue';
  const params=new URLSearchParams({filter,sort,search,...(!portalId?{board:board?.id||''}:{}),...(cursor?{cursor}:{})}).toString();
  useEffect(()=>{
    const t=setTimeout(()=>{setCursor('');setSearch(input.trim())},250);
    return ()=>clearTimeout(t);
  },[input]);
  useEffect(()=>{
    const c=new AbortController();
    setLoading(true);setError('');
    if(!cursor)setResult(undefined);
    portalRequest<Result>(endpoint+'?'+params,'GET',undefined,undefined,c.signal).then(r=>{
      if(c.signal.aborted)return;
      setResult(old=>cursor?{...r,requests:[...(old?.requests||[]),...r.requests]}:r);
      if(initial.current){
        const row=r.requests.find(v=>v.ref===initial.current);
        if(row){setSelected(row);initial.current=null}
        else if(r.next)setCursor(r.next);
        else{initial.current=null;setError('This request is unavailable in the current queue.')}
      }
    }).catch(e=>{if(!c.signal.aborted){setError(errorMessage(e));setResult(undefined);setSelected(undefined)}})
      .finally(()=>{if(!c.signal.aborted)setLoading(false)});
    return ()=>c.abort();
  },[endpoint,params,load,cursor]);
  async function open(row?:RequestRow){
    if(sending||selected?.ref===row?.ref)return false;
    if(draft.trim()&&!await showConfirm({variant:'warning',title:'Discard draft?',message:'Your message has not been sent.',confirmLabel:'Discard'}))return false;
    writeDraft('');setSelected(row);
    const url=new URL(location.href);
    if(row)url.searchParams.set('request',row.ref);else url.searchParams.delete('request');
    history.replaceState(history.state,'',url);
    return true;
  }
  const refresh=()=>{setCursor('');setLoad(v=>v+1)};
  const labels=['Key','Summary','Request type','Requester',...(columns.includes('Organisation')?['Organisation']:[]),'Assignee',
    ...(columns.includes('Status')?['Status']:[]),...(columns.includes('SLAs')?['SLAs']:[]),'Updated'];
  return <main className="agent-queue">
    <SettingsHeader title={board?.name||'Service desk queue'} description="Review customer requests, check deadlines and respond from the activity panel.">
      <ActionButton text="Refresh" icon={RefreshCw} enabled={!loading} onClick={refresh}/>
    </SettingsHeader>
    <div className="queue-filters">
      <label><Search size={16}/><input type="search" value={input} aria-label="Search requests" placeholder="Search requests, people or organisations" onChange={e=>setInput(e.target.value)}/></label>
      <SegmentedTabs aria-label="Queue filters" items={filters.map(value=>({value,label:value,count:result?.counts[value]}))}
        value={filter} onChange={v=>{setFilter(v);setCursor('')}}/>
      <div style={{width:145}}><SearchableSingleSelect value={sort} options={['Newest','Oldest'].map(id=>({id,label:id+' first'}))} allowClear={false} onChange={id=>{if(id){setCursor('');setSort(id)}}}/></div>
    </div>
    {board&&caps?.canManageBoards&&<details><summary>Queue settings</summary>
      <div className="queue-filters">{['Organisation','Status','SLAs'].map(c=><label key={c}>
        <input type="checkbox" checked={columns.includes(c)} onChange={e=>setColumns(e.target.checked?[...columns,c]:columns.filter(v=>v!==c))}/>{c}</label>)}
        <ActionButton text="Save queue defaults" onClick={async()=>{
          try{
            const {id,name,...config}=board;
            await portalRequest('/api/boards/'+id,'PATCH',{configuration:{...config,filter,sort,columns}});
            setStatus('Queue defaults saved.');
          }catch(e){setError(errorMessage(e))}
        }}/>
      </div>
    </details>}
    {error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}
    <RecordTable>
      <thead><tr style={tableHeaderRowStyle}>{labels.map(col=><th key={col} style={tableHeaderStyle} scope="col">{col}</th>)}</tr></thead>
      <tbody>{result?.requests.map(r=><tr key={r.ref} style={tableRowStyle} aria-selected={r.ref===selected?.ref} onClick={()=>void open(r)}>
        <td style={tableCellStyle}><button className="queue-key" type="button">{r.activityKey}</button></td>
        <td style={{...tableCellStyle,minWidth:195,maxWidth:340,fontWeight:500}}>{r.title}</td>
        <td style={tableCellStyle}>{r.requestType}</td>
        <td style={tableCellStyle}>{r.requester}</td>
        {columns.includes('Organisation')&&<td style={tableCellStyle}>{r.organization}</td>}
        <td style={tableCellStyle}>{r.assignee}</td>
        {columns.includes('Status')&&<td style={tableCellStyle}><span style={statusBadgeStyle}>{r.status}</span></td>}
        {columns.includes('SLAs')&&<td style={tableCellStyle}>{r.clocks.length?r.clocks.map(c=>
          <div className="queue-goal" key={c.id} data-breach={!!c.breachedAt} title={c.dueAt?new Date(c.dueAt).toLocaleString():undefined}>
            {c.field} · {c.breachedAt?'Breached':c.state.toLowerCase()}</div>):'—'}</td>}
        <td style={tableCellStyle}>{new Date(r.updatedAt).toLocaleString()}</td>
      </tr>)}
      {!result?.requests.length&&!error&&<tr><td colSpan={labels.length} style={tableCellStyle}>{loading?'Loading requests…':result?.setup||'No requests match this view.'}</td></tr>}
      </tbody>
    </RecordTable>
    <div className="queue-filters">
      {result?.next&&<ActionButton text="More requests" enabled={!loading} onClick={()=>setCursor(result.next!)}/>}
      {(caps?.canAccessDeskCustomers||caps?.canConfigureWorkspace)&&<Link to={'/workspaces/'+workspaceId+'/settings/configuration/support/general'}>Customers &amp; access</Link>}
    </div>
    {selected&&renderActivity(selected.activityId,<Conversation key={selected.ref} row={selected} root={root} refresh={refresh}
      draft={draft} setDraft={writeDraft} busy={sending} setBusy={setSending}/>,()=>open())}
  </main>
}

function Conversation({row,root,draft,setDraft,busy,setBusy,refresh}:{row:RequestRow;root:string;draft:string;setDraft:(v:string)=>void;busy:boolean;setBusy:(b:boolean)=>void;refresh:()=>void}){
  const [thread,setThread]=useState<Thread>(),[error,setError]=useState('');
  const [audience,setAudience]=useState<Audience>('INTERNAL'),[update,reload]=useState(0);
  const [key,setKey]=useState(()=>crypto.randomUUID());
  const path=root+row.portalId+'/queue/'+row.ref;
  useEffect(()=>{
    const c=new AbortController();
    portalRequest<Thread>(path,'GET',undefined,undefined,c.signal).then(t=>{if(!c.signal.aborted)setThread(t)})
      .catch(e=>{if(!c.signal.aborted){setThread(undefined);setError(errorMessage(e))}});
    return ()=>c.abort();
  },[path,update]);
  async function send(){
    if(!draft.trim()||busy)return;
    setBusy(true);setError('');
    try{
      await portalRequest(path,'POST',{body:draft,audience},undefined,undefined,key);
      setDraft('');setKey(crypto.randomUUID());setAudience('INTERNAL');reload(n=>n+1);refresh();
    }catch(e){setError(errorMessage(e))}finally{setBusy(false)}
  }
  return <section className="queue-thread">
    <h3>Customer conversation</h3>
    <details><summary>Request details and SLAs</summary>
      {thread?.answers.map((a,i)=><p key={i}>{a.label} · {a.value}</p>)}
      {row.clocks.map(c=><p key={c.id}>{c.field} · {c.state} · {c.calendar}{c.dueAt&&' · Due '+new Date(c.dueAt).toLocaleString()}</p>)}
    </details>
    {thread?.messages.map((m,i)=><div key={i} data-private={m.audience==='INTERNAL'}>
      <strong>{m.audience==='INTERNAL'?'Internal note':m.authorKind==='AGENT'?'Public agent reply':'Customer reply'}</strong>
      <small> · {new Date(m.createdAt).toLocaleString()}</small><p>{m.body}</p>
    </div>)}
    <SegmentedTabs<Audience> value={audience} aria-label="Message audience" items={[{value:'INTERNAL',label:'Internal note',disabled:busy},{value:'PUBLIC',label:'Public reply',disabled:busy}]}
      onChange={async v=>{
        if(v===audience||busy)return;
        if(draft.trim()&&!await showConfirm({variant:'warning',title:'Switch audience?',message:'This discards the current draft.',confirmLabel:'Discard draft'}))return;
        setDraft('');setAudience(v);setKey(crypto.randomUUID());
      }}/>
    <p>{audience==='PUBLIC'?'Visible to customers who can access this request.':'Visible only to staff.'}</p>
    <textarea aria-label="Message" value={draft} rows={4} disabled={busy||!thread} onChange={e=>setDraft(e.target.value)}/>
    {error&&<p role="alert">{error}</p>}
    <ActionButton enabled={!!thread&&!busy&&!!draft.trim()} text={audience==='PUBLIC'?'Send public reply':'Add internal note'} color="black" onClick={()=>void send()}/>
  </section>
}
