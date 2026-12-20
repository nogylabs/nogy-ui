import {showConfirm} from '../../../shared/components/notice';
import {useState,useEffect} from 'react';
import {useParams} from 'react-router-dom';
import {SettingsCardShell} from '../../../shared/components/settings/SettingsCardShell';
import ActionButton from '../../../shared/components/ActionButton';
import {portalAddress,accents, portalRequest,errorMessage,type Portal,type PortalType,typeLabel} from '../api/management';
import PortalSetupWizard from '../components/PortalSetupWizard';
import PortalPublications from '../components/PortalPublications';
import PortalDomains from '../components/PortalDomains';
import PortalInvitations from '../components/PortalInvitations';
import ServiceDeskSettings from '../components/ServiceDeskSettings';
import './settings.css';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

export default function PortalSettings({scope}:{scope?:PortalType}){
 const {portalId}=useParams();
 const {workspaceId}=useWorkspaceRouteIds();
 const base='/api/workspaces/'+workspaceId+'/portals';
 const [sites,setSites]=useState<Portal[]|null>(null),[load,setLoad]=useState(0),[message,setMessage]=useState('');
 const [workspaceKey,setWorkspaceKey]=useState('');
 const [editing,setEditing]=useState<Portal|null|undefined>(undefined);
 useEffect(()=>{
   const controller=new AbortController();
   setSites(null);
   portalRequest<{portals:Portal[];workspaceKey:string}>(base,'GET',undefined,undefined,controller.signal)
    .then(({portals,workspaceKey})=>{if(!controller.signal.aborted){
      setWorkspaceKey(portals.some(p=>p.publicKey===workspaceKey)?'':workspaceKey);
      const list=portals.filter(p=>(!scope||scope===p.type)&&(!portalId||portalId===p.id));
      setSites(list);setMessage(portalId&&!list.length?'Portal unavailable. Open workspace settings to choose a site.':'');
    }}).catch(e=>{if(!controller.signal.aborted)setMessage(errorMessage(e))});
   return ()=>controller.abort();
 },[base,scope,portalId,load]);
 const update=(site:Portal)=>setSites(old=>[...(old||[]).filter(p=>p.id!==site.id),site]);
 return <section className="portal-settings">
   <div className="site-heading"><div><h2>{scope==='SERVICE_DESK'?'Service Management':scope?'Documentation':'Workspace portals'}</h2>
   <p className="portal-help">{scope==='DOCUMENTATION'?'Publish selected Wiki revisions and keep drafts internal.':'Choose who can use the portal and what visitors see when they arrive.'}</p></div>
   {!portalId&&sites&&<ActionButton color="black" text="Create portal" onClick={()=>setEditing(null)}/>}</div>
   {message&&<p role="status">{message}</p>}
   {!sites&&(message?<ActionButton text="Retry" onClick={()=>setLoad(load+1)}/>:<p>Loading portals…</p>)}
   {sites?.length===0&&!portalId&&<SettingsCardShell style={{padding:32}}><h3>Create your first site</h3><p>Choose an audience, customise the home page and preview it. Saving creates a draft. You decide when it opens.</p></SettingsCardShell>}
   {sites?.map(site=><Site key={site.id} portal={site} workspaceId={workspaceId!} path={base+'/'+site.id} edit={()=>setEditing(site)} update={update} reload={()=>setLoad(load+1)}/>)}
   {editing!==undefined&&<PortalSetupWizard defaultKey={workspaceKey} base={base} scope={scope} current={editing??undefined} close={()=>{setEditing(undefined);setLoad(load+1)}} done={p=>{update(p);setEditing(undefined);setMessage('Portal settings saved.')}}/>}
 </section>
}

function Site({portal:p,path,edit,workspaceId,update,reload}:{portal:Portal;path:string;workspaceId:string;edit:()=>void;update:(p:Portal)=>void;reload:()=>void}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[panel,setPanel]=useState('');
 const {primary,live,origin}=portalAddress(p);
 async function change(suffix:string,data:unknown,method='POST'){
   if(busy)return;
   setBusy(true);
   try{
     const result=await portalRequest<{portal:Portal;txt?:{name:string;value:string}}>(path+suffix,method,data,p.revision);
     update(result.portal);setMessage('Portal settings saved.');return result.txt;
   }catch(e){setMessage(errorMessage(e))}finally{setBusy(false)}
 }
 const tools=['Address','Invitations','Published content',...(p.type==='SERVICE_DESK'?['Staff','Organisations','Request types','Customer actions','Offerings','SLAs']:[])];
 return <SettingsCardShell style={{padding:24,marginBottom:18,borderTop:'3px solid '+accents[p.branding.accent||'slate']}}>
   <div className="site-heading"><div><small>{typeLabel(p.type)} · {live?'Live':p.desiredEnabled?'Awaiting setup':'Draft'}</small><h2>{p.name}</h2></div>
    <div className="actions"><ActionButton text="Edit" onClick={edit}/><ActionButton text={p.desiredEnabled?'Disable portal':'Enable portal'} enabled={!busy} color={p.desiredEnabled?'danger':'black'} onClick={async()=>{if(!p.desiredEnabled||await showConfirm({title:'Disable portal?',message:'Visitors will lose access until you enable this portal again.',variant:'warning',confirmLabel:'Disable portal'}))void change('',{desiredEnabled:!p.desiredEnabled},'PATCH')}}/></div></div>
   <dl><dt>Audience</dt><dd>{p.mode==='PUBLIC'?'Public documentation':p.mode==='CUSTOMER'?'Invited customers':'Invited readers'}</dd>
    <><dt>Portal address</dt><dd>{p.type==='DOCUMENTATION'?'/help/docs/':'/help/support/'}{p.slug}</dd></><dt>Custom domain</dt><dd>{primary?.hostnameAscii||'None'}</dd>
    <dt>Welcome</dt><dd>{p.branding.welcome||'Default greeting'}</dd></dl>
   {!p.installationEnabled&&<p className="notice">A system administrator must enable the Help Centre in Settings.</p>}
   {live&&origin&&<div className="actions"><a href={origin} target="_blank" rel="noreferrer">Open portal ↗</a><ActionButton text="Copy link" onClick={()=>void navigator.clipboard.writeText(origin).then(()=>setMessage('Link copied.'),()=>setMessage(origin))}/></div>}
   <div className="site-tools">{tools.map(label=><button key={label} type="button" aria-expanded={panel===label} onClick={()=>setPanel(panel===label?'':label)}>{label}</button>)}</div>
   {message&&<p role="status">{message}</p>}
   {panel&&<div className="site-panel">
    <ActionButton text="Refresh" onClick={reload}/>
    {panel==='Address'?<PortalDomains portal={p} busy={busy} mutate={(s,d)=>change(s,d)}/>:
    panel==='Invitations'?<PortalInvitations path={path} disabled={busy} revision={p.revision} change={(email,revoke)=>change('/grants',{email,revoke})} readOnly={p.type==='SERVICE_DESK'}/>:
    panel==='Published content'?<PortalPublications path={path} workspaceId={workspaceId!} revision={p.revision} disabled={busy} save={data=>change('/publications',data)}/>:
    <ServiceDeskSettings saveError={message==='Portal settings saved.'?'':message} key={panel} tab={panel==='Request types'?'Forms':panel} path={path} workspaceId={workspaceId} portalId={p.id} revision={p.revision} disabled={busy} save={data=>change('/desk',data)}/>}
   </div>}
 </SettingsCardShell>
}