import OrganisationTypeIcon from '../../../shared/components/organisation/OrganisationTypeIcon';
import {AssociationTable} from './WorkspaceCatalogueSettingsPanel';
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import { SettingsCardShell } from '../../../shared/components/settings/SettingsCardShell';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import CatalogueEntityFormModal, {
  type CatalogueEntityFormValues,
} from '../../../shared/components/CatalogueEntityFormModal';
import type { UserSelectorOption } from '../../../shared/components/UserSelector';
import { showToast } from '../../../shared/components/toast';

type Scope = {
  mode: 'ALL' | 'SELECTED';
  ids: string[];
  revision?: string;
  orgs: { id: string; name: string; members: { contact: { email: string } }[] }[];
};

export default function WorkspaceOrganisations({ workspaceId }: { workspaceId: string }) {
  const [scope, setScope] = useState<Scope>();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [leftPage,setLeftPage]=useState(0),[rightPage,setRightPage]=useState(0);
  const [busy,setBusy]=useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState<UserSelectorOption[]>([]);
  const path = getRuntimeApiBase() + '/api/workspaces/' + workspaceId + '/catalogue/organisations';
  const headers = {
    Authorization: 'Bearer ' + localStorage.getItem('token'),
    'Content-Type': 'application/json',
  };

  async function load() {
    const r = await fetch(path, { headers, cache: 'no-store' });
    if (!r.ok) throw Error();
    const v = await r.json();
    setScope(v);
    return v as Scope;
  }

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(path, { headers, signal: ctrl.signal, cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const v = await r.json();
        if (!ctrl.signal.aborted) setScope(v);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setStatus('Unable to load organisations.');
      });
    return () => ctrl.abort();
  }, [path]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(getRuntimeApiBase() + '/api/system/users?lifecycle=all', { credentials: 'include' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) return;
        const itemsRaw = Array.isArray((data as { items?: unknown }).items)
          ? (data as { items: unknown[] }).items
          : Array.isArray((data as { users?: unknown }).users)
            ? (data as { users: unknown[] }).users
            : Array.isArray(data)
              ? data
              : [];
        setDirectoryUsers(
          itemsRaw.map((u: any) => ({
            id: String(u.id),
            email: String(u.email || ''),
            fullName: u.fullName || undefined,
            avatarFileId: u.avatarFileId ?? null,
          })),
        );
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function persist(ids: string[]) {
    if (!scope?.revision || busy) return;
    setBusy(true);
    try {
      const r = await fetch(path, {
        headers: { ...headers, ...(scope.revision ? { 'If-Match': scope.revision } : {}) },
        method: 'PUT',
        body: JSON.stringify({ mode: 'SELECTED', ids }),
      });
      if (r.status === 409) {
        setStatus('The selection changed elsewhere. Refresh the list and try again.');
        await load();
        return;
      }
      if (!r.ok) throw Error();
      await load();
      setStatus('');
    } catch {
      setStatus('Unable to save. Refresh the list and try again.');
    } finally {setBusy(false)}
  }

  const ids = scope?.ids ?? [];
  const orgs=scope?.orgs||[];
  const matches=orgs.filter(o=>[o.name,...o.members.map(m=>m.contact.email)].some(v=>v.toLowerCase().includes(search.trim().toLowerCase())));
  const selected=orgs.filter(o=>ids.includes(o.id));
  const rightPageCount=Math.max(1,Math.ceil(selected.length/5));
  const page=Math.min(rightPage,rightPageCount-1);

  const onCreate = async (values: CatalogueEntityFormValues) => {
    setCreating(true);
    try {
      const response = await fetch(getRuntimeApiBase() + '/api/catalogue/organisations', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'create',
          name: values.name,
          description: values.description,
          ownerUserId: values.ownerUserId,
          productIds: values.relations.products || [],
          serviceIds: values.relations.services || [],
          workspaceIds: values.workspaceIds?.length ? values.workspaceIds : [workspaceId],
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Unable to create organisation.');
      showToast({ variant: 'green', message: 'Organisation created' });
      setCreateOpen(false);
      await load();
    } catch (e: unknown) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Create failed' });
    } finally {
      setCreating(false);
    }
  };

  return <SettingsCardShell style={{padding:16,marginBottom:22}}>
    <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',justifyContent:'space-between'}}>
      <h3 style={{margin:0,fontSize:16}}>Organisations</h3>
      <ActionButton text="Create organisation" icon={Plus} color="black" onClick={()=>setCreateOpen(true)}/>
    </div>
    <p style={{fontSize:13,color:'var(--ng-fg-muted,#475467)'}}>Add organisations from the catalogue to give them access.</p>
    {status&&<p role="status">{status}</p>}
    <AssociationTable kind="organisation" meta={{plural:'Organisations'}} icon={<OrganisationTypeIcon size={14} box={24}/>}
      leftQ={search} setLeftQ={q=>{setSearch(q);setLeftPage(0)}} loading={!scope} readOnly={busy}
      leftSlice={matches.slice(leftPage*5,leftPage*5+5)} leftPage={leftPage} setLeftPage={setLeftPage} leftPageCount={Math.ceil(matches.length/5)}
      rightPage={page} rightPageCount={rightPageCount} setRightPage={setRightPage}
      rightSlice={selected.slice(page*5,page*5+5).map(o=>({...o,entityId:o.id,archivedAt:null,activityCount:0}))}
      attachedIds={new Set(selected.map(o=>o.id))} onAttach={id=>void persist([...ids,id])} onRemove={o=>void persist(ids.filter(id=>id!==o.entityId))}
      details={o=><details><summary style={{cursor:'pointer'}}>{o.members.length} {o.members.length===1?"customer":"customers"}</summary>
        {o.members.map(m=><p key={m.contact.email}>{m.contact.email}</p>)}</details>}/>
    <CatalogueEntityFormModal
      open={createOpen}
      kind="organisation"
      saving={creating}
      directoryUsers={directoryUsers}
      initialWorkspaceIds={[workspaceId]}
      onClose={() => !creating && setCreateOpen(false)}
      onSubmit={onCreate}
    />
  </SettingsCardShell>
}
