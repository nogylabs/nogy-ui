import {Eye} from 'lucide-react';
import {useEffect,useState,useRef} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';
import ActionButton from '../../../shared/components/ActionButton';
import {portalRequest,PortalRequestError,errorMessage,type Portal} from '../api/management';
import PortalPublications from './PortalPublications';
import '../pages/settings.css';

export default function PagePublicationDialog({workspaceId,pageId}:{workspaceId:string;pageId:string}){
 const path='/api/workspaces/'+workspaceId+'/portals';
 const [sites,setSites]=useState<Portal[]>([]),[key,setKey]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const site=sites.find(row=>row.id===key);
 async function open(){
   dialog.current?.showModal();setBusy(true);setMessage('');
   try{
     const {portals}=await portalRequest<{portals:Portal[]}>(path);
     const docs=portals.filter(p=>p.type==='DOCUMENTATION');setSites(docs);setKey(docs.length===1?docs[0].id:'');
   }catch(e){setMessage(errorMessage(e))}finally{setBusy(false)}
 }
 async function save(input:unknown){
   if(!site||busy)return;
   setBusy(true);
   try{
     const {portal}=await portalRequest<{portal:Portal}>(path+'/'+key+'/publications','POST',input,site.revision);
     setSites(sites.map(row=>row.id===key?portal:row));setMessage('Visibility updated for '+portal.name+'.');
   }catch(e){
     setMessage(errorMessage(e));
     if(e instanceof PortalRequestError&&e.status===409){
       const latest=await portalRequest<{portal:Portal}>(path+'/'+key).catch(()=>null);
       if(latest)setSites(rows=>rows.map(row=>row.id===key?latest.portal:row));
     }
   }finally{setBusy(false)}
 }
 return <><ActionButton icon={Eye} text="Page visibility" onClick={()=>void open()}/>
 {createPortal(<dialog ref={dialog} className="portal-settings page-publication" aria-label="Page visibility" onClose={()=>{setSites([]);setKey('')}}>
   <div className="site-heading"><h2>Page visibility</h2><ActionButton text="Close" onClick={()=>dialog.current?.close()}/></div>
   <p>Pages stay internal until released. Publishing here never publishes a parent, sibling or future edit. Include subpages to change the whole branch together.</p>
   {message&&<p role="status">{message}</p>}
   {sites.length>0?<label>Destination<select disabled={busy} value={key} onChange={e=>{setKey(e.target.value);setMessage('')}}>
    <option value="">Choose a site</option>{sites.map(p=><option key={p.id} value={p.id}>{p.name} · {p.mode}</option>)}
   </select></label>:!busy&&!message&&<Link to={'/workspaces/'+workspaceId+'/settings/configuration/wiki/published-content'}>Set up a portal in workspace settings</Link>}
   {site&&<><p>{site.mode==='PUBLIC'?'Anyone can read released content on this site.':'Only authorised visitors can read releases.'} {!site.desiredEnabled||!site.installationEnabled?'This site is offline.':''}</p>
    <PortalPublications key={key} pageId={pageId} workspaceId={workspaceId} revision={site.revision} path={path+'/'+key} disabled={busy} save={save}/></>}
 </dialog>,document.body)}</>
}