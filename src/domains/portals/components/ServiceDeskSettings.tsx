import {settingsTableStyle,settingsHeaderCellStyle,settingsHeaderRowStyle,settingsCellStyle,settingsRowStyle} from '../../../shared/components/settings/settingsTableStyles';
import WizardShell from '../../../shared/components/WizardShell';
import {FileText,Settings2,Check} from 'lucide-react';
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
  transitionGroups:{bindingId:string;name:string;edges:{id:string;from:string;to:string;enabled:boolean}[]}[];
  roster:{visibility:string;people:Staff[]};review:{agentIds:string[]}|null;
  organizations:{id:string;brandName:string;enabled:boolean;sharingDefault:string;organization:{name:string;members:Member[]}}[];
  forms:(Named&{version:number;fields:{label:string;type:string;required:boolean}[]})[];
  bindings:{id:string;displayOrder:number;formId:string;category:string;statusMap:Record<string,string>;slug:string;displayName:string;enabled:boolean;approvedConfigVersion:number}[];
  entities:(Named&{type:string;versions:Named[]})[];helpArticles:{id:string;title:string}[];offerings:(Named&{enabled:boolean})[];slaFields:Named[];
  policies:{id:string;field: {name:string};goal:string;minutes:number;active:boolean}[];
  statuses:{key:string;name:string}[];defaults:Record<string,string>;
};
type Props={saveError?:string;tab:string;path:string;workspaceId:string;portalId:string;revision:number;disabled:boolean;save:(input:unknown)=>Promise<unknown>};
export default function ServiceDeskSettings({saveError,tab,path,workspaceId,portalId,revision,disabled,save}:Props){
  const [data,setData]=useState<Settings|null>(null),[message,setMessage]=useState('');
  const [directorySearch,setDirectorySearch]=useState('');
  const matchingOrganizations=useMemo(()=>data?.organizations.filter(o=>
    [o.brandName,o.organization.name,...o.organization.members.map(m=>m.contact.email)]
      .some(value=>value.toLowerCase().includes(directorySearch.trim().toLowerCase()))) || [],[data,directorySearch]);
  const directory=useClientTablePage(matchingOrganizations);
  const [query,setQuery]=useState('');
  const matchingTypes=useMemo(()=>data?.bindings.filter(t=>
    [t.displayName,t.slug,t.category].some(v=>v.toLowerCase().includes(query.trim().toLowerCase())))||[],[data,query]);
  const types=useClientTablePage(matchingTypes);

  const [displayOrder,setOrder]=useState(0);
  const [step,setStep]=useState(-1),[editing,setEditing]=useState(false);
  const [name,setName]=useState(''),[slug,setSlug]=useState(''),[category,setCategory]=useState('Support'),[enabled,setEnabled]=useState(true);
  function setup(binding?:Settings['bindings'][number]){
    setOrder(binding?.displayOrder??0);setEditing(!!binding);setStep(0);setName(binding?.displayName||'');setSlug(binding?.slug||'');setFormId(binding?.formId||'');
    setStatusMap(binding?.statusMap||data?.defaults||{});setEnabled(binding?.enabled??true);setCategory(binding?.category||'Support');
  }
  const steps=[
    {id:'form',label:'Request form',hint:'Choose a published form and review the fields customers will see.',icon:FileText},
    {id:'details',label:'Customer view',hint:'Name this request and choose the statuses shown to customers.',icon:Settings2},
    {id:'review',label:'Review',hint:'Check the form version and availability before saving.',icon:Check}
  ];
  const [primaryId,setPrimaryId]=useState('');
  const [agents,setAgents]=useState<string[]>([]),[formId,setFormId]=useState(''),[statusMap,setStatusMap]=useState<Record<string,string>>({});
  useEffect(()=>{
    const c=new AbortController();
    portalRequest<Settings>(path+'/desk','GET',undefined,undefined,c.signal).then(r=>{if(!c.signal.aborted){setData(r);setAgents(r.review?.agentIds||[]);setStatusMap(r.defaults);setMessage('');}})
      .catch(e=>{if(!c.signal.aborted)setMessage(errorMessage(e));});
    return ()=>c.abort();
  },[path,revision]);
  useEffect(()=>setStep(-1),[revision]);
  function submit(event:React.FormEvent<HTMLFormElement>,extra:Record<string,unknown>){
    event.preventDefault();
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    void save({...fields,...extra});
  }
  const action=(caption:string)=><ActionButton type="submit" text={caption} enabled={!disabled} color="black"/>;
  const form=data?.forms.find(f=>f.id===formId);
  return <section>
    {tab==='Staff'&&<p><Link to={'/workspaces/'+workspaceId+'/portals/'+portalId+'/queue'}>Open agent queue</Link></p>}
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
    {tab==='Staff' && <form onSubmit={e=>submit(e,{action:'review',approvedIds:data.roster.people.map(p=>p.id),agentIds:agents})}>
      <h3>Review staff access</h3><p>Everyone listed can have internal workspace access. Select the people who handle customer conversations. Instance administrators also have infrastructure access.</p>
      {data.roster.people.map(p=><label className="inline" key={p.id}><input type="checkbox" checked={agents.includes(p.id)} onChange={e=>setAgents(e.target.checked?[...agents,p.id]:agents.filter(id=>id!==p.id))}/>{p.fullName || p.email} {p.fullName && p.email}</label>)}
      <label>Additional staff email to approve before granting membership<input name="futureEmail" type="email"/></label>
      {data.roster.visibility!=='PRIVATE'?<p>Set workspace visibility to Private before accepting service requests.</p>:action('Approve staff access')}</form>}
    {tab==='Organisations' && <><p>Choose organisations in <Link to={'/workspaces/'+workspaceId+'/settings?tab=products-services'}>Products &amp; Services</Link>. Catalogue administrators manage customers under Home → Products &amp; Services.</p>
      <label>Find an organisation or customer<input type="search" value={directorySearch} onChange={e=>setDirectorySearch(e.target.value)}/></label>
      <SettingsListControls {...directory} onPageSizeChange={directory.setPageSize} onPrev={directory.goPrev} onNext={directory.goNext}/>
      {directory.pageItems.map(o=><details key={o.id}><summary>{o.brandName} · {o.enabled?'Active':'Archived'}</summary><label>Default request visibility<select disabled={disabled} value={o.sharingDefault} onChange={e=>void save({action:'organisationAudience',audienceId:o.id,visibility:e.target.value})}><option value="OWN">Requester only</option><option value="ORGANIZATION">Organisation members</option></select></label><ul>{o.organization.members.map(m=><li key={m.contact.email}>{m.contact.email} · {m.revokedAt?'Revoked':'Member'}</li>)}</ul></details>)}</>}
    {tab==='Customer actions' && <section><h3>Customer transitions</h3>
      {!data.transitionGroups.length && <p>Configure a request type in Forms to choose its customer actions.</p>}
      {data.transitionGroups.map(group=><section key={group.bindingId}><h4>{group.name}</h4>
        {group.edges.length ? <table style={settingsTableStyle}><thead><tr style={settingsHeaderRowStyle}><th style={settingsHeaderCellStyle}>Workflow transition</th><th style={settingsHeaderCellStyle}>Allow customer</th></tr></thead>
          <tbody>{group.edges.map(edge=><tr style={settingsRowStyle} key={edge.id}><td style={settingsCellStyle}>{edge.from} → {edge.to}</td><td style={settingsCellStyle}><input type="checkbox" role="switch"
            aria-label={group.name+' '+edge.from+' → '+edge.to} checked={edge.enabled} disabled={disabled}
            onChange={e=>void save({action:'customerTransition',bindingId:group.bindingId,edgeId:edge.id,enabled:e.target.checked})}/></td></tr>)}</tbody>
        </table> : <p>No published transitions for this request type.</p>}</section>)}</section>}
    {tab==='Forms' && <>
      <div className="site-heading">
        <label style={{margin:0,flex:'0 1 340px'}}>
          <input type="search" aria-label="Search request types" placeholder="Search request types or categories"
            value={query} onChange={e=>setQuery(e.target.value)}/>
        </label>
        <ActionButton text="Add request type" enabled={!disabled} color="black" onClick={()=>setup()}/>
      </div>
      {!data.bindings.length?<p>Publish a Request or Incident form in <Link to={'/workspaces/'+workspaceId+'/forms'}>Forms</Link> to get started.</p>:
        <div className="portal-table">
          <table style={settingsTableStyle}>
            <thead><tr style={settingsHeaderRowStyle}>
              {['Request type','Category','Form revision','Status','Actions'].map(h=><th key={h} style={settingsHeaderCellStyle}>{h}</th>)}
            </tr></thead>
            <tbody>{types.pageItems.map(b=><tr key={b.id} style={settingsRowStyle}>
              <td style={settingsCellStyle}><strong>{b.displayName}</strong><small>{b.slug}</small></td>
              <td style={settingsCellStyle}>{b.category}</td>
              <td style={settingsCellStyle}>v{b.approvedConfigVersion}</td>
              <td style={settingsCellStyle}><span className="portal-state" data-active={b.enabled}>{b.enabled?'Active':'Disabled'}</span></td>
              <td style={settingsCellStyle}><ActionButton text="Edit request type" enabled={!disabled} onClick={()=>setup(b)}/></td>
            </tr>)}</tbody>
          </table>
          {!matchingTypes.length&&<p role="status">No matching request types.</p>}
        </div>}
      {matchingTypes.length>5&&<SettingsListControls {...types} onPageSizeChange={types.setPageSize} onPrev={types.goPrev} onNext={types.goNext}/>}
      {step>=0&&<WizardShell error={saveError} steps={steps} stepIndex={step} onClose={()=>{if(!disabled)setStep(-1)}} footer={<>
        <ActionButton text="Cancel" enabled={!disabled} onClick={()=>setStep(-1)}/>
        {step>0&&<ActionButton text="Back" enabled={!disabled} onClick={()=>setStep(step-1)}/>}
        <ActionButton color="black" text={step===2?'Confirm':'Next'} enabled={!disabled&&!!form&&(step===0||!!name.trim()&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)&&(editing||!data.bindings.some(b=>b.slug===slug)))}
          onClick={()=>{if(step<2)setStep(step+1);else void save({action:'binding',displayOrder,formId,version:form?.version,statusMap,enabled,name,slug,category})}}/>
      </>}>
        <h2>{steps[step].label}</h2>
        {step===0&&<><label>Published form<select value={formId} onChange={e=>setFormId(e.target.value)}><option value="">Choose a form</option>
         {data.forms.map(f=><option key={f.id} value={f.id}>{f.name} · Revision {f.version}</option>)}</select></label>
         {!data.forms.length&&<p>Open Forms in this workspace and publish an internal Request or Incident form with Summary and an eligible default creator.</p>}
         {form&&<ul>{form.fields.map((f,i)=><li key={i}>{f.label} · {f.type}{f.required?' · Required':''}</li>)}</ul>}</>}
        {step===1&&<>
         <label>Customer-facing name<input value={name} onChange={e=>setName(e.target.value)}/></label>
         <label>Slug<input disabled={editing} value={slug} onChange={e=>setSlug(e.target.value)}/></label>
         <p>Use a unique name with lowercase letters, numbers and hyphens, such as product-help.</p>
         <label>Display order (lowest first)<input type="number" min="0" max="9999" value={displayOrder} onChange={e=>setOrder(Number(e.target.value))}/></label>
         <label>Category<input value={category} onChange={e=>setCategory(e.target.value)}/></label>
         <label className="inline"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>Accept requests</label>
         <details><summary>Customer-facing statuses</summary>{data.statuses.map(s=><label key={s.key}>{s.name}<select value={statusMap[s.key]||'In review'} onChange={e=>setStatusMap({...statusMap,[s.key]:e.target.value})}>
           {['Open','In progress','Waiting for you','Resolved','Cancelled','In review'].map(v=><option key={v}>{v}</option>)}</select></label>)}</details></>}
        {step===2&&<><h3>{name}</h3><p>Order {displayOrder} · {category} · {slug} · {enabled?'Accepting requests':'Disabled'}</p>
        <p>{form?.name} · Revision {form?.version}</p><p>Review customer actions after changing a form. Changing the linked form clears its transition permissions.</p></>}
      </WizardShell>}
    </>}
    {tab==='Offerings' && <><form onSubmit={e=>{
      const f=new FormData(e.currentTarget);
      submit(e,{action:'offering',enabled:f.has('enabled'),audiences:f.getAll('audiences'),guides:f.getAll('guides'),versions:f.getAll('versions'),components:f.getAll('components'),
        startsAt:f.get('startsAt')?new Date(String(f.get('startsAt'))).toISOString():null,endsAt:f.get('endsAt')?new Date(String(f.get('endsAt'))).toISOString():null});
    }}>
      <label>Product or service<select name="entityId" required value={primaryId} onChange={e=>setPrimaryId(e.target.value)}><option value="">Choose an item</option>{data.entities.filter(e=>e.type!=='COMPONENT').map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label>Related service<select name="relatedEntityId"><option value="">None</option>{data.entities.filter(e=>e.type==='SERVICE' && e.id!==primaryId).map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label>Request type<select name="requestTypeId" required>{data.bindings.map(b=><option key={b.id} value={b.id}>{b.displayName}</option>)}</select></label>
      <label>Customer label<input name="name" required/></label><label>Customer description<textarea name="description" required/></label>
      <fieldset><legend>Entitled organisations</legend>{data.organizations.map(o=><label key={o.id} className="inline"><input type="checkbox" name="audiences" value={o.id}/>{o.brandName}</label>)}</fieldset>
      <details><summary>Version, component and help options</summary>
        <label>Published versions<select multiple name="versions">{data.entities.find(e=>e.id===primaryId)?.versions.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        <label>Eligible components<select multiple name="components">{data.entities.filter(e=>e.type==='COMPONENT').map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
        <label>Help articles<select multiple name="guides">{data.helpArticles.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
        <label>Known issue article<select name="issue"><option value="">None</option>{data.helpArticles.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
        <label>Advisory starts<input type="datetime-local" name="startsAt"/></label><label>Advisory ends<input type="datetime-local" name="endsAt"/></label>
        <label>Preferred agent<select name="defaultAgentId"><option value="">Use form assignment</option>{data.roster.people.filter(p=>data.review?.agentIds.includes(p.id)).map(p=><option value={p.id} key={p.id}>{p.fullName||p.email}</option>)}</select></label>
      </details><label className="inline"><input type="checkbox" name="enabled" defaultChecked/>Publish offering</label>{action('Save offering')}</form><ul>{data.offerings.map(o=><li key={o.id}>{o.name} · {o.enabled?'Published':'Disabled'}</li>)}</ul></>}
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