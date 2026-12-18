import {useEffect,useState} from 'react';
import {ChevronDown,ChevronRight,FileText,History} from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import {portalRequest,errorMessage} from '../api/management';
import {settingsTableStyle,settingsHeaderCellStyle,settingsHeaderRowStyle,settingsCellStyle,settingsRowStyle} from '../../../shared/components/settings/settingsTableStyles';

type Page={id:string;title:string;versionNumber:number;parentPageId:string|null;sortOrder:number;_count:{children:number};
  portalPublications:{currentGeneration:number|null;releases:{versionNumber:number;generation:number;rollbackGeneration?:number}[]}[]};
type Batch={pages:Page[];next:number|null;matched:string[]};
type NodeProps={path:string;query:string;selected:string;select:(id:string)=>void;expanded:Set<string>;toggle:(id:string)=>void};
function Rows({level,parent,results,...props}:NodeProps & {level:number;parent:string|null;results?:Page[]}){
  const {path,query,selected,select,expanded,toggle}=props;
  const [offset,setOffset]=useState(0), [batch,setBatch]=useState<Batch>();
  const [error,setError]=useState(''), [busy,setBusy]=useState(false);
  useEffect(()=>{
    if(results)return;
    const c=new AbortController();
    const params=new URLSearchParams({tree:'1',offset:String(offset),q:query});
    if(parent)params.set('parent',parent);
    setBusy(true);setError('');
    portalRequest<Batch>(path+'/publications?'+params,'GET',undefined,undefined,c.signal).then(data=>{
      if(!c.signal.aborted)setBatch(old=>({...data,pages:[...new Map([...(old?.pages||[]),...data.pages].map(p=>[p.id,p])).values()]}));
    }).catch(e=>{if(!c.signal.aborted)setError(errorMessage(e))}).finally(()=>{if(!c.signal.aborted)setBusy(false)});
    return ()=>c.abort();
  },[path,parent,offset,query,results]);
  const all=results||batch?.pages||[];
  const rows=query?all.filter(p=>p.parentPageId===parent||(!parent&&!all.some(a=>a.id===p.parentPageId)))
    .sort((a,b)=>a.sortOrder-b.sortOrder||a.title.localeCompare(b.title)):all;
  return <>
    {rows.map(p=>{
      const pub=p.portalPublications[0],live=pub?.releases.find(r=>r.generation===pub.currentGeneration);
      const rollback=live?.rollbackGeneration;
      const open=query?all.some(n=>n.parentPageId===p.id):expanded.has(p.id);
      return <Branch key={p.id} row={<tr style={{...settingsRowStyle,background:p.id===selected?'var(--ng-shell-selected,#f2f4f7)':undefined}}>
        <td style={{...settingsCellStyle,paddingLeft:12+level*18}}>
          <div style={{display:'flex',alignItems:'center',gap:6}}>
            {p._count.children&&!query?<button type="button" className="tree-toggle" aria-expanded={open} aria-label={'Toggle '+p.title} onClick={()=>toggle(p.id)}>
              {open?<ChevronDown size={16}/>:<ChevronRight size={16}/>}</button>:<FileText size={16}/>}
            <button type="button" className="tree-title" onClick={()=>select(p.id)}>{p.title}</button>
            {p._count.children>0&&<small>({p._count.children})</small>}
          </div>
        </td>
        <td style={settingsCellStyle}>{live?live.versionNumber===p.versionNumber?'Published':'Changes pending':'Internal'}</td>
        <td style={settingsCellStyle}>{live?'v'+live.versionNumber:'—'} {rollback&&<span title={'Rollback history · '+pub.releases.map(r=>'v'+r.versionNumber).join(' ← ')}><History size={14}/></span>}</td>
      </tr>}>
        {open&&<Rows {...props} parent={p.id} level={level+1} results={query?all:undefined}/>}
      </Branch>
    })}
    {!results&&(busy||error||!rows.length||batch?.next!=null)&&<tr><td colSpan={3} style={settingsCellStyle}>
      {error|| (busy?'Loading pages…':!rows.length?'No matching pages':<ActionButton text="Load more" onClick={()=>setOffset(batch!.next!)}/>)}
    </td></tr>}
  </>;
}
function Branch({row,children}:{row:React.ReactNode;children:React.ReactNode}){return <>{row}{children}</>}
export default function PublicationTree({path,revision,selected,select}:Pick<NodeProps,'path'|'selected'|'select'>&{revision:number}){
  const [input,setInput]=useState(''),[query,setQuery]=useState('');
  const [expanded,setExpanded]=useState(()=>new Set<string>());
  useEffect(()=>{const timer=setTimeout(()=>setQuery(input.trim()),250);return ()=>clearTimeout(timer)},[input]);
  return <>
    <input type="search" placeholder="Search all wiki pages" aria-label="Search all wiki pages" value={input} onChange={e=>setInput(e.target.value)} style={{maxWidth:480,marginBottom:16}}/>
    <div style={{overflowX:'auto'}}><table style={settingsTableStyle}>
      <thead><tr style={settingsHeaderRowStyle}>{['Page','Visibility','Live revision'].map(h=><th key={h} style={settingsHeaderCellStyle}>{h}</th>)}</tr></thead>
      <tbody><Rows key={JSON.stringify([path,query,revision])} parent={null} level={0} {...{path,query,selected,select,expanded}} toggle={id=>{
        const next=new Set(expanded); if(next.has(id))next.delete(id);else next.add(id);setExpanded(next);
      }}/></tbody>
    </table></div>
  </>;
}
