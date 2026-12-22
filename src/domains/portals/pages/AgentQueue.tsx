import SlaIndicator, { type SlaClock } from '../../../shared/components/SlaIndicator';
import {useRef} from 'react';
import {ChevronDown,ChevronLeft,ChevronRight,Download,Search,Settings2,Shapes} from 'lucide-react';
import SettingsHeader from '../../../shared/components/settings/SettingsHeader';
import RecordTable,{tableHeaderRowStyle,tableHeaderStyle,tableRowStyle,tableCellStyle} from '../../../shared/components/RecordTable';
import {showConfirm} from '../../../shared/components/notice';
import { useWorkspaceCapabilities } from '../../../shared/capabilities/useWorkspaceCapabilities';
import { useEffect, useState } from 'react';
import { Link,useParams } from 'react-router-dom';
import { portalRequest, errorMessage } from '../api/management';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import StatusLabel from '../../../shared/components/StatusLabel';
import UserBadge from '../../../shared/components/UserBadge';
import FieldCustomizationModal from '../../../shared/components/FieldCustomizationModal';
import { getLucideIconByName } from '../../../shared/lib/lucideIcon';
import './settings.css';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

type Clock = SlaClock & { id:string; field:string };
type AssigneeUser={id:string;email:string;fullName?:string|null};
type RequestRow={activityId:string;updatedAt:string;requestType:string;requestTypeIcon?:string|null;requestTypeColor?:string|null;requester:string;assignee:string;assigneeUser?:AssigneeUser|null;portalId:string;ref:string;activityKey:string;title:string;organization:string;status:string;statusCategory?:string|null;statusColor?:string|null;mine:boolean;unassigned:boolean;clocks:Clock[]};
type Board={id:string;name:string;portalId?:string;filter:string;sort:string;columns:string[];requestTypeIds?:string[];dataSource?:unknown};
type Result={requests:RequestRow[];next:string|null;setup?:string;counts:Record<string,number>};
type ThreadLookup={activityId:string;activityKey:string;answers:{label:string;value:string}[]};
type Props={
  board?:Board;
  subscribeActivityUpdated:(refresh:()=>void)=>()=>void;
  renderActivity:(id:string,content:React.ReactNode,close:()=>Promise<boolean>)=>React.ReactNode;
};
const QUEUE_COLUMNS=['Key','Summary','Request type','Requester','Organisation','Assignee','Status','SLAs','Updated'];
const PAGE=50;
function initialColumns(board?:Board){
  const saved=board?.columns||[];
  if(saved.includes('Key'))return saved.filter(c=>QUEUE_COLUMNS.includes(c));
  return ['Key','Summary','Request type','Requester',...(saved.length?saved:['Organisation','Status','SLAs']),'Assignee','Updated']
    .filter((c,i,list)=>QUEUE_COLUMNS.includes(c)&&list.indexOf(c)===i);
}

function csvCell(value:string){
  const text=value??'';
  return /[",\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;
}

export default function AgentQueue({board,renderActivity,subscribeActivityUpdated}:Props){
  const {portalId:routePortal}=useParams();
  const {workspaceId,workspacePath}=useWorkspaceRouteIds();
  const {caps,loading:loadingCapabilities}=useWorkspaceCapabilities(workspaceId);
  const portalId=board?.portalId||routePortal;
  const root='/api/workspaces/'+workspaceId+'/portals/';
  const [filter,setFilter]=useState(board?.filter||'All'),[sort,setSort]=useState(board?.sort||'Newest');
  const [columns,setColumns]=useState(()=>initialColumns(board));
  const [input,setInput]=useState(''),[search,setSearch]=useState('');
  const [load,setLoad]=useState(0),[page,setPage]=useState(0),[cursors,setCursors]=useState(['']);
  const [result,setResult]=useState<Result>(),[loading,setLoading]=useState(true);
  const [error,setError]=useState(''),[status,setStatus]=useState('');
  const [selected,setSelected]=useState<RequestRow>();
  const [checked,setChecked]=useState<Set<string>>(new Set());
  const [outOfView,setOutOfView]=useState(false);
  const [draft,writeDraft]=useState('');
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [sortOpen,setSortOpen]=useState(false);
  const initial=useRef(new URLSearchParams(location.search).get('request'));
  const lookingUp=useRef(false);
  const filters=['All',...(portalId?[]:['Open','Waiting for customer']),'Mine','Unassigned','At risk','Breached'];
  const endpoint=portalId?root+portalId+'/queue':root+'workspace-queue';
  const cursor=cursors[page]||'';
  const params=new URLSearchParams({filter,sort,search,...(!portalId?{board:board?.id||''}:{}),...(cursor?{cursor}:{})}).toString();
  const resetPaging=()=>{setPage(0);setCursors(['']);setChecked(new Set())};
  useEffect(()=>{
    const t=setTimeout(()=>{resetPaging();setSearch(input.trim())},250);
    return ()=>clearTimeout(t);
  },[input]);
  useEffect(()=>{
    const c=new AbortController();
    setLoading(true);setError('');
    setResult(undefined);
    portalRequest<Result>(endpoint+'?'+params,'GET',undefined,undefined,c.signal).then(async r=>{
      if(c.signal.aborted)return;
      setResult(r);
      if(!initial.current)return;
      const row=r.requests.find(v=>v.ref===initial.current);
      if(row){setSelected(row);setOutOfView(false);initial.current=null;return}
      if(r.next){
        setCursors(prev=>prev[page+1]===r.next?prev:[...prev.slice(0,page+1),r.next!]);
        setPage(p=>p+1);
        return;
      }
      if(lookingUp.current||!portalId){initial.current=null;setError('This request is unavailable in the current queue.');return}
      lookingUp.current=true;
      const ref=initial.current;
      try{
        const thread=await portalRequest<ThreadLookup>(root+portalId+'/queue/'+ref,'GET',undefined,undefined,c.signal);
        if(c.signal.aborted)return;
        setSelected({
          activityId:thread.activityId,ref,portalId,activityKey:thread.activityKey,title:thread.activityKey,
          requestType:'',requester:'',assignee:'',organization:'',status:'',statusCategory:null,statusColor:null,updatedAt:new Date().toISOString(),
          mine:false,unassigned:false,clocks:[],
        });
        setOutOfView(true);
        initial.current=null;
      }catch(e){
        if(!c.signal.aborted){initial.current=null;setError(errorMessage(e)||'This request is unavailable in the current queue.')}
      }finally{lookingUp.current=false}
    }).catch(e=>{if(!c.signal.aborted){setError(errorMessage(e));setResult(undefined);setSelected(undefined)}})
      .finally(()=>{if(!c.signal.aborted)setLoading(false)});
    return ()=>c.abort();
  },[endpoint,params,load,page,portalId,root]);
  async function open(row?:RequestRow){
    if(selected?.ref===row?.ref)return false;
    if(draft.trim()&&!await showConfirm({variant:'warning',title:'Discard draft?',message:'Your message has not been sent.',confirmLabel:'Discard'}))return false;
    writeDraft('');setSelected(row);setOutOfView(false);
    const url=new URL(location.href);
    if(row)url.searchParams.set('request',row.ref);else url.searchParams.delete('request');
    history.replaceState(history.state,'',url);
    return true;
  }
  useEffect(()=>subscribeActivityUpdated(()=>{resetPaging();setLoad(v=>v+1)}),[subscribeActivityUpdated]);
  useEffect(()=>{
    const refreshClocks=()=>{if (!document.hidden) {resetPaging();setLoad(v=>v+1)}};
    document.addEventListener('visibilitychange',refreshClocks);
    const daily=window.setInterval(refreshClocks,86400000);
    return ()=>{document.removeEventListener('visibilitychange',refreshClocks);window.clearInterval(daily)};
  },[]);
  const rows=result?.requests||[];
  const total=result?.counts[filter]??rows.length;
  const start=rows.length?page*PAGE+1:0;
  const end=page*PAGE+rows.length;
  const exportRows=rows.filter(r=>checked.has(r.ref));
  function exportCsv(){
    if(!exportRows.length)return;
    const heads=columns.filter(c=>QUEUE_COLUMNS.includes(c));
    const lines=[heads.join(',')].concat(exportRows.map(r=>{
      const sla=r.clocks.map(c=>c.field+' '+(c.state||'')).join('; ');
      const cell:Record<string,string>={Key:r.activityKey,Summary:r.title,'Request type':r.requestType,Requester:r.requester,Organisation:r.organization,Assignee:r.assignee,Status:r.status,SLAs:sla,Updated:new Date(r.updatedAt).toISOString()};
      return heads.map(h=>csvCell(cell[h]||'')).join(',');
    }));
    const blob=new Blob([lines.join('\n')],{type:'text/csv;charset=utf-8'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='queue.csv';a.click();
    URL.revokeObjectURL(a.href);
  }
  async function saveColumns(next:string[]){
    const cols=next.filter(c=>QUEUE_COLUMNS.includes(c));
    setColumns(cols.length?cols:['Key','Summary']);
    if(!board||!caps?.canManageBoards)return;
    try{
      const {id,name,...config}=board;
      await portalRequest('/api/boards/'+id,'PATCH',{configuration:{...config,filter,sort,columns:cols.length?cols:['Key','Summary']}});
      setStatus('Queue defaults saved.');
    }catch(e){setError(errorMessage(e))}
  }
  const labels=['',...columns.filter(c=>QUEUE_COLUMNS.includes(c))];
  return <main className="agent-queue">
    <SettingsHeader title={board?.name||'Service desk queue'} description="Review customer requests, check deadlines and respond from the activity panel.">
      <div className="queue-toolbar">
        <div className="queue-pager">
          <span>Showing {start} - {end} of {total}</span>
          <div className="queue-pager-btns">
            <button type="button" aria-label="Previous page" disabled={page===0||loading} onClick={()=>{if(page>0)setPage(page-1)}}>
              <ChevronLeft size={16}/>
            </button>
            <button type="button" aria-label="Next page" disabled={!result?.next||loading} onClick={()=>{
              if(!result?.next)return;
              setCursors(prev=>prev[page+1]===result.next?prev:[...prev.slice(0,page+1),result.next!]);
              setPage(page+1);
            }}>
              <ChevronRight size={16}/>
            </button>
          </div>
        </div>
        <ActionButton text={checked.size?`Export (${checked.size})`:'Export'} icon={Download} color="gray"
          enabled={checked.size>0} onClick={exportCsv}
          title={checked.size?'Export selected requests to CSV':'Select requests to export'}/>
        <ActionIconButton icon={Settings2} title="Configure columns" disabled={!!board && loadingCapabilities} onClick={()=>setSettingsOpen(true)}/>
      </div>
    </SettingsHeader>
    <div className="queue-filters">
    <label><Search size={16}/><input type="search" value={input} aria-label="Search requests" placeholder="Search requests, people or organisations" onChange={e=>setInput(e.target.value)}/></label>
    <SegmentedTabs aria-label="Queue filters" items={filters.map(value=>({value,label:value,count:result?.counts[value]}))}
      value={filter} onChange={v=>{setFilter(v);resetPaging()}}/>
    <div className="queue-sort">
      <ActionButton text={(sort==='Oldest'?'Oldest':'Newest')+' first'} icon={ChevronDown} color="gray" enabled
        onClick={()=>setSortOpen(v=>!v)} title="Sort requests"/>
      {sortOpen&&<>
        <div style={{position:'fixed',inset:0,zIndex:1000}} onClick={()=>setSortOpen(false)}/>
        <div role="listbox" aria-label="Sort" style={{position:'absolute',top:'100%',right:0,marginTop:8,zIndex:1001,minWidth:160,background:'#fff',border:'1px solid #EAECF0',borderRadius:10,boxShadow:'0 12px 30px rgba(16,24,40,0.12)',overflow:'hidden'}}>
          {['Newest','Oldest'].map(id=><button key={id} type="button" role="option" aria-selected={sort===id}
            style={{width:'100%',border:0,background:sort===id?'#F2F4F7':'#fff',padding:'10px 12px',textAlign:'left',cursor:'pointer',font:'inherit'}}
            onClick={()=>{setSort(id);resetPaging();setSortOpen(false)}}>{id} first</button>)}
        </div>
      </>}
    </div>
    </div>
    {error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}
    {outOfView&&selected&&<p role="status">This request is outside the current queue filters. Activity detail is still open.</p>}
    <RecordTable>
      <thead><tr style={tableHeaderRowStyle}>{labels.map((col,i)=><th key={col||'select'} style={tableHeaderStyle} scope="col">
        {i===0?<input type="checkbox" aria-label="Select all requests" checked={!!rows.length&&rows.every(r=>checked.has(r.ref))}
          onChange={e=>setChecked(e.target.checked?new Set(rows.map(r=>r.ref)):new Set())}/>:col}
      </th>)}</tr></thead>
      <tbody>{rows.map(r=>{
        const TypeIcon=getLucideIconByName(r.requestTypeIcon)||Shapes;
        const typeColor=typeof r.requestTypeColor==='string'&&r.requestTypeColor.trim().startsWith('#')?r.requestTypeColor.trim():'#667085';
        return <tr key={r.ref} style={tableRowStyle} aria-selected={r.ref===selected?.ref} onClick={()=>void open(r)}>
        <td style={tableCellStyle} onClick={e=>e.stopPropagation()}>
          <input type="checkbox" aria-label={'Select '+r.activityKey} checked={checked.has(r.ref)}
            onChange={e=>{const next=new Set(checked);if(e.target.checked)next.add(r.ref);else next.delete(r.ref);setChecked(next)}}/>
        </td>
        {columns.includes('Key')&&<td style={tableCellStyle} onClick={e=>e.stopPropagation()}>
          <Link className="queue-key" to={workspacePath+'/activities/'+encodeURIComponent(r.activityKey)}
            onClick={e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();void open(r)}}>{r.activityKey}</Link>
        </td>}
        {columns.includes('Summary')&&<td style={{...tableCellStyle,minWidth:145,maxWidth:240,whiteSpace:'normal',overflowWrap:'anywhere',fontWeight:500}}>{r.title}</td>}
        {columns.includes('Request type')&&<td style={{...tableCellStyle,maxWidth:165,whiteSpace:'normal',overflowWrap:'anywhere'}}>
          <span className="queue-type"><TypeIcon size={16} color={typeColor}/>{r.requestType||'—'}</span>
        </td>}
        {columns.includes('Requester')&&<td style={{...tableCellStyle,maxWidth:165,whiteSpace:'normal',overflowWrap:'anywhere'}}>{r.requester}</td>}
        {columns.includes('Organisation')&&<td style={{...tableCellStyle,maxWidth:165,whiteSpace:'normal',overflowWrap:'anywhere'}}>{r.organization}</td>}
        {columns.includes('Assignee')&&<td style={tableCellStyle}>{r.assigneeUser
          ? <UserBadge email={r.assigneeUser.email} fullName={r.assigneeUser.fullName} userId={r.assigneeUser.id} size={24} textSize={12}/>
          : <span style={{fontSize:12,color:'#667085'}}>Unassigned</span>}</td>}
        {columns.includes('Status')&&<td className="queue-status" style={tableCellStyle}>
          {r.status
            ? <StatusLabel statusName={r.status} statusCategory={r.statusCategory} color={r.statusColor}/>
            : '—'}
        </td>}
        {columns.includes('SLAs')&&<td className="queue-slas" style={tableCellStyle}>{r.clocks.length?[...r.clocks].sort((a,b)=>(a.goal||'').localeCompare(b.goal||'')).map(c=>
          <div className="queue-goal" key={c.id}>
            <small>{c.field}</small><SlaIndicator clock={c}/></div>):'—'}</td>}
        {columns.includes('Updated')&&<td style={tableCellStyle}>{new Date(r.updatedAt).toLocaleString()}</td>}
      </tr>})}
      {!rows.length&&!error&&<tr><td colSpan={labels.length} style={tableCellStyle}>{loading?'Loading requests…':result?.setup||'No requests match this view.'}</td></tr>}
      </tbody>
    </RecordTable>
    <div className="queue-filters">
      {(caps?.canAccessDeskCustomers||caps?.canConfigureWorkspace)&&<Link to={workspacePath+'/settings/configuration/support/general'}>Customers &amp; access</Link>}
    </div>
    {selected&&renderActivity(selected.activityId,null,()=>open())}
    {settingsOpen&&<FieldCustomizationModal columnNames={QUEUE_COLUMNS} selectedFields={columns}
      description="Select which columns to display in the queue table. Checked columns stay at the top."
      onSave={next=>void saveColumns(next)} onClose={()=>setSettingsOpen(false)}/>}
  </main>
}
