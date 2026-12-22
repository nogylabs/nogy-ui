import { useWorkspaceHref } from '../../../shared/routing/workspace-route';
import {settingsTableStyle,settingsHeaderCellStyle,settingsHeaderRowStyle,settingsCellStyle,settingsRowStyle} from '../../../shared/components/settings/settingsTableStyles';
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import { useClientTablePage } from '../../../shared/components/settings/useClientTablePage';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ActionButton from '../../../shared/components/ActionButton';
import { portalRequest, errorMessage } from '../api/management';

type Named={id:string;name:string};
type Staff={id:string;fullName:string|null;email:string|null};
type Member={revokedAt:string|null;contact:{email:string}};
type Settings={
  requireCustomerApproval:boolean;
  pending:{contactId:string;contact:{email:string};requestedAt:string}[];
  roster:{visibility:string;people:Staff[];assignable?:Staff[]};
  organizations:{id:string;brandName:string;enabled:boolean;sharingDefault:string;organization:{name:string;members:Member[]}}[];
  bindings:{id:string;displayOrder:number;formId:string;category:string;statusMap:Record<string,string>;slug:string;displayName:string;enabled:boolean;approvedConfigVersion:number}[];
  slaFields:Named[];
  policies:{id:string;field: {name:string};goal:string;minutes:number;active:boolean}[];
  statuses:{key:string;name:string}[];defaults:Record<string,string>;
};
type Props={saveError?:string;tab:string;path:string;workspaceId:string;portalId:string;revision:number;disabled:boolean;save:(input:unknown)=>Promise<unknown>};
export default function ServiceDeskSettings({saveError,tab,path,workspaceId,portalId,revision,disabled,save}:Props){
  const workspacePath = useWorkspaceHref(workspaceId);
  const [data,setData]=useState<Settings|null>(null),[message,setMessage]=useState('');
  const [directorySearch,setDirectorySearch]=useState('');
  const matchingOrganizations=useMemo(()=>data?.organizations.filter(o=>
    [o.brandName,o.organization.name,...o.organization.members.map(m=>m.contact.email)]
      .some(value=>value.toLowerCase().includes(directorySearch.trim().toLowerCase()))) || [],[data,directorySearch]);
  const directory=useClientTablePage(matchingOrganizations);
  useEffect(()=>{
    const c=new AbortController();
    portalRequest<Settings>(path+'/desk','GET',undefined,undefined,c.signal).then(r=>{if(!c.signal.aborted){setData(r);setMessage('');}})
      .catch(e=>{if(!c.signal.aborted)setMessage(errorMessage(e));});
    return ()=>c.abort();
  },[path,revision]);

  function submit(event:React.FormEvent<HTMLFormElement>,extra:Record<string,unknown>){
    event.preventDefault();
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    void save({...fields,...extra});
  }
  const action=(caption:string)=><ActionButton type="submit" text={caption} enabled={!disabled} color="black"/>;

  return <section>
    {tab==='Staff'&&<p><Link to={workspacePath+'/portals/'+portalId+'/queue'}>Open agent queue</Link></p>}
    {message && <p role="alert">{message}</p>}{!data?<p>Loading service desk settings…</p>:<>
    {tab==='Access requests'&&<>
      <label className="inline"><input type="checkbox" role="switch" checked={data.requireCustomerApproval}
        disabled={disabled} onChange={e=>void save({action:'approvalMode',enabled:e.target.checked})}/>
        Require manager approval for new customers</label>
      <p>Verified customers can sign in automatically when approval is off. Existing requests still need a decision. Organisation membership is managed separately.</p>
      <h3>Pending requests</h3>
      {!data.pending.length?<p>No requests are waiting for review.</p>:<div style={{overflowX:'auto'}}>
        <table style={settingsTableStyle}><thead><tr style={settingsHeaderRowStyle}>
          {['Customer','Requested','Decision'].map(k=><th key={k} style={settingsHeaderCellStyle}>{k}</th>)}</tr></thead>
          <tbody>{data.pending.map(row=><tr key={row.contactId} style={settingsRowStyle}>
            <td style={settingsCellStyle}>{row.contact.email}</td>
            <td style={settingsCellStyle}>{new Date(row.requestedAt).toLocaleDateString()}</td>
            <td style={settingsCellStyle}>{['APPROVED','REJECTED'].map(decision=><ActionButton key={decision} enabled={!disabled}
              text={decision==='APPROVED'?'Approve':'Reject'} onClick={()=>void save({action:'reviewCustomer',contactId:row.contactId,decision})}/>)}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </>}
    {tab==='Staff' && <p>Internal staff access follows workspace membership. Add or remove people in workspace members.</p>}
    {tab==='Organisations' && <><p>Choose organisations in <Link to={workspacePath+'/settings?tab=products-services'}>Products &amp; Services</Link>. Catalogue administrators manage customers under Home → Products &amp; Services.</p>
      <label>Find an organisation or customer<input type="search" value={directorySearch} onChange={e=>setDirectorySearch(e.target.value)}/></label>
      <SettingsListControls {...directory} onPageSizeChange={directory.setPageSize} onPrev={directory.goPrev} onNext={directory.goNext}/>
      {directory.pageItems.map(o=><details key={o.id}><summary>{o.brandName} · {o.enabled?'Active':'Archived'}</summary><label>Default request visibility<select disabled={disabled} value={o.sharingDefault} onChange={e=>void save({action:'organisationAudience',audienceId:o.id,visibility:e.target.value})}><option value="OWN">Requester only</option><option value="ORGANIZATION">Organisation members</option></select></label><ul>{o.organization.members.map(m=><li key={m.contact.email}>{m.contact.email} · {m.revokedAt?'Revoked':'Member'}</li>)}</ul></details>)}</>}
    {tab==='SLAs' && <><ActionButton text="Apply suggested SLA fields" enabled={!disabled} onClick={()=>void save({action:'suggestSlas'})}/><form onSubmit={e=>{const f=new FormData(e.currentTarget),targets=Object.fromEntries(['CRITICAL','HIGH','MEDIUM','LOW','LOWEST'].filter(p=>f.get(p)).map(p=>[p,Number(f.get(p))]));submit(e,{action:'sla',targets,minutes:Number(f.get('minutes')),business:f.has('business'),active:f.has('active')});}}>
      <p>Create each SLA as a custom field with type SLA in field administration, then configure its goal here.</p>
      <label>SLA field<select name="fieldId" required>{data.slaFields.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <label>Goal<select name="goal"><option value="FIRST_RESPONSE">First public agent response</option><option value="RESOLUTION">Resolution</option></select></label>
      <label>Default target in minutes<input type="number" min="1" max="525600" required name="minutes"/></label>
      <details><summary>Priority targets</summary>{['CRITICAL','HIGH','MEDIUM','LOW','LOWEST'].map(p=><label key={p}>{p}<input type="number" min="1" max="525600" name={p}/></label>)}</details>
      <label className="inline"><input type="checkbox" name="business"/>Count working calendar hours</label>
      <label className="inline"><input type="checkbox" name="active" defaultChecked/>Start this goal on new requests</label>{action('Save SLA policy')}</form>
      <ul>{data.policies.map(p=><li key={p.id}>{p.field.name} · {p.goal} · {p.minutes} min · {p.active?'Active':'Disabled'}</li>)}</ul></>}
    </>}
  </section>;
}