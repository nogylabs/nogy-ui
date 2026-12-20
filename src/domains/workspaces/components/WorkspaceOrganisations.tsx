import OrganisationTypeIcon from '../../../shared/components/organisation/OrganisationTypeIcon';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import {AssociationTable} from './WorkspaceCatalogueSettingsPanel';
import {showConfirm} from '../../../shared/components/notice';
import { useState, useEffect } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import { SettingsCardShell } from '../../../shared/components/settings/SettingsCardShell';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

type Scope = {
  mode: 'ALL' | 'SELECTED';
  ids: string[];
  revision?: string;
  orgs: { id: string; name: string; members: { contact: { email: string } }[] }[];
};

export default function WorkspaceOrganisations({ workspaceId }: { workspaceId: string }) {
  const [scope, setScope] = useState<Scope>();
  const [draft, setDraft] = useState<{ mode: 'ALL' | 'SELECTED'; ids: string[] } | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [leftPage,setLeftPage]=useState(0),[rightPage,setRightPage]=useState(0);
  const [busy,setBusy]=useState(false),[conflict,setConflict]=useState(false);
  const [load, setLoad] = useState(0);
  const path = getRuntimeApiBase() + '/api/workspaces/' + workspaceId + '/catalogue/organisations';
  const headers = {
    Authorization: 'Bearer ' + localStorage.getItem('token'),
    'Content-Type': 'application/json',
  };

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(path, { headers, signal: ctrl.signal, cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const v = await r.json();
        if (!ctrl.signal.aborted) {
          if(conflict && scope && draft){
            if(scope.mode===v.mode && draft.mode===v.mode){
              // Reapply only toggles changed in this draft, preserving unrelated concurrent edits.
              const ids=new Set<string>(v.ids);
              for(const {id} of (v as Scope).orgs){
                if(scope.ids.includes(id)===draft.ids.includes(id))continue;
                if(draft.ids.includes(id))ids.add(id);else ids.delete(id);
              }
              setDraft({mode:v.mode,ids:[...ids]});
              setStatus('The latest selection includes your pending changes. Review it before saving.');
            }else{
              setDraft({mode:v.mode,ids:v.ids});
              setStatus('The selection mode changed. Review the latest selection and reapply your changes.');
            }
            setConflict(false);
          } else setDraft((prev) => prev ?? { mode: v.mode, ids: v.ids });
          setScope(v);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setStatus('Unable to load organisations.');
      });
    return () => ctrl.abort();
  }, [path, load]);

  async function save() {
    if (!scope?.revision || !draft || busy || conflict) return;
    if(!await showConfirm({variant:'warning',title:'Save organisation access?',message:'Removed organisations lose access here. Staff keep the request history.',confirmLabel:'Save'}))return;
    setBusy(true);
    try {
      const r = await fetch(path, {
        headers: { ...headers, ...(scope.revision ? { 'If-Match': scope.revision } : {}) },
        method: 'PUT',
        body: JSON.stringify({ mode: draft.mode, ids: draft.ids }),
      });
      if (r.status === 409) {
        setConflict(true);
        setStatus('The selection changed elsewhere. Reload to compare before saving.');
        return;
      }
      if (!r.ok) throw Error();
      const body = await r.json().catch(() => ({}));
      setStatus('Organisation selection saved.');
      setScope((s) =>
        s ? { ...s, mode: draft.mode, ids: draft.ids, revision: body.revision || s.revision } : s,
      );
      setLoad((n) => n + 1);
    } catch {
      setStatus('Unable to save. Refresh the list and try again.');
    } finally {setBusy(false)}
  }

  const mode = draft?.mode ?? scope?.mode ?? 'ALL';
  const ids = draft?.ids ?? scope?.ids ?? [];


  const orgs=scope?.orgs||[];
  const matches=orgs.filter(o=>[o.name,...o.members.map(m=>m.contact.email)].some(v=>v.toLowerCase().includes(search.trim().toLowerCase())));
  const selected=orgs.filter(o=>ids.includes(o.id)!==(mode==='ALL'));
  const toggle=(id:string)=>{
    setDraft({mode,ids:ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]});
    setStatus('');
  };
  const rightPageCount=Math.max(1,Math.ceil(selected.length/5));
  const page=Math.min(rightPage,rightPageCount-1);
  const dirty=scope&&(scope.mode!==mode||scope.ids.length!==ids.length||scope.ids.some(id=>!ids.includes(id)));
  return <SettingsCardShell style={{padding:16,marginBottom:22}}>
    <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',justifyContent:'space-between'}}>
      <h3 style={{margin:0,fontSize:16}}>Organisations</h3>
      <SegmentedTabs<'ALL'|'SELECTED'> aria-label="Organisation selection" items={[{value:'ALL',label:'All including future'},{value:'SELECTED',label:'Selected only'}]}
        value={mode} onChange={value=>{if(value!==mode)setDraft({mode:value,ids:[]})}}/>
      <ActionButton text="Save selection" enabled={!!dirty&&!busy&&!conflict} color="black" onClick={()=>void save()}/>
    </div>
    <p style={{fontSize:13,color:'var(--ng-fg-muted,#475467)'}}>{mode==='ALL'?'New organisations are included automatically. Remove one to exclude it.':'Add organisations from the catalogue to give them access.'}</p>
    {status&&<p role="status">{status}</p>}
    {conflict&&<ActionButton text="Reload and review" onClick={()=>{setStatus('Loading the latest selection…');setLoad(v=>v+1)}}/>}
    <AssociationTable kind="organisation" meta={{plural:'Organisations'}} icon={<OrganisationTypeIcon size={14} box={24}/>}
      leftQ={search} setLeftQ={q=>{setSearch(q);setLeftPage(0)}} loading={!scope} readOnly={busy||conflict}
      leftSlice={matches.slice(leftPage*5,leftPage*5+5)} leftPage={leftPage} setLeftPage={setLeftPage} leftPageCount={Math.ceil(matches.length/5)}
      rightPage={page} rightPageCount={rightPageCount} setRightPage={setRightPage}
      rightSlice={selected.slice(page*5,page*5+5).map(o=>({...o,entityId:o.id,archivedAt:null,activityCount:0}))}
      attachedIds={new Set(selected.map(o=>o.id))} onAttach={toggle} onRemove={o=>toggle(o.entityId)}
      details={o=><details><summary style={{cursor:'pointer'}}>{o.members.length} {o.members.length===1?"customer":"customers"}</summary>
        {o.members.map(m=><p key={m.contact.email}>{m.contact.email}</p>)}</details>}/>
  </SettingsCardShell>
}
