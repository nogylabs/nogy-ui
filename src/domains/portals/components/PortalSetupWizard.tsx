import PortalAccent from './PortalAccent';
import HomeModules from './HomeModules';
import DomainPicker from './DomainPicker';
import {useState} from 'react';
import {BookOpen, Check, Globe, Lock, Paintbrush, PanelsTopLeft} from 'lucide-react';
import WizardShell from '../../../shared/components/WizardShell';
import ActionButton from '../../../shared/components/ActionButton';
import {accents, errorMessage, portalRequest, type Portal, type PortalType, typeLabel} from '../api/management';
import {supportSections,sectionLabels,defaultSections} from './portal-layout';

export default function PortalSetupWizard({defaultKey,base,scope,current,close,done}:{defaultKey:string;base:string;scope?:PortalType;current?:Portal;close:()=>void;done:(p:Portal)=>void}) {
  const [index,setIndex]=useState(0), [busy,setBusy]=useState(false), [error,setError]=useState('');
  const [name,setName]=useState(current?.name??''),[type,setType]=useState<PortalType>(current?.type??scope??'DOCUMENTATION');
  const [published,setPublished]=useState(current?.mode==='PUBLIC');
  const [welcome,setWelcome]=useState(current?.branding.welcome??''),[accent,setAccent]=useState(current?.branding.accent??'system');
  const [colour,setColour]=useState(current?.branding.colour||'#175cd3');
  const activeColour=accent==='custom'?colour:accents[accent];
  const [sections,setSections]=useState(type==='SERVICE_DESK'?supportSections(current?.branding.sections??defaultSections(type)):current?.branding.sections??defaultSections(type));
  const [draft,setDraft]=useState(current);
  const [publicKey,setKey]=useState(current?.publicKey||defaultKey);
  const key=publicKey.trim();
  const validKey=/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key);
  const address=location.origin+(type==='DOCUMENTATION'?'/help/docs/':'/help/support/')+(current?.slug||key);
  const [hostname,setHostname]=useState('');
  const docs=type==='DOCUMENTATION';
  const steps=[
    {id:'name',label:'Basics',hint:'Give your site a name visitors will recognise.',icon:PanelsTopLeft},
    {id:'access',label:'Audience',hint:'Who should be able to open this site?',icon:Lock},
    {id:'layout',label:docs?'Content':'Customer home',hint:'Choose what appears on your home page. Move items to set their order.',icon:BookOpen},
    {id:'brand',label:'Appearance',hint:'Preview the colours and welcome message visitors will see.',icon:Paintbrush},
    {id:'host',label:'Address',hint:'Use your workspace address or connect a custom domain. Your site stays offline until enabled.',icon:Globe},
    {id:'review',label:'Review',hint:'Check your settings before saving.',icon:Check}
  ];
  const slug=name.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80).replace(/-$/,'');
  const primary=draft?.domains.find(d=>d.primary&&!d.detachedAt)?.hostnameAscii;
  const audience=docs?(published?'Public documentation':'Invited readers'):'Verified customers';
  async function save(){
    if(busy)return;
    setBusy(true);setError('');
    try{
      let portal=draft;
      if(!portal){
        portal=(await portalRequest<{portal:Portal}>(base,'POST',{name,slug,type})).portal;
        setDraft(portal);
      }
      const path=base+'/'+portal.id;
      if(hostname.trim()&&!primary){
        portal=(await portalRequest<{portal:Portal}>(path+'/domains','POST',{hostname:hostname.trim()},portal.revision)).portal;
        setDraft(portal);
      }
      const data={name,...(publicKey.trim()?{publicKey:publicKey.trim().toLowerCase()}:{}),branding:{accent,welcome,sections,...(accent==='custom'?{colour}:{})},...(docs?{mode:published?'PUBLIC':'RESTRICTED',confirmPublic:published}:{})};
      const saved=await portalRequest<{portal:Portal}>(path,'PATCH',data,portal.revision);
      done(saved.portal);
    }catch(e){setError(errorMessage(e)+' Check the address or reopen the saved draft before retrying.');}finally{setBusy(false)}
  }
  const preview=<div className="portal-preview" style={{borderTopColor:activeColour}}>
    <small>Visitor preview</small><h2 style={{color:activeColour}}>{name||typeLabel(type)}</h2>
    {sections.map(k=><p key={k}>{k==='welcome'?welcome||'How can we help?':sectionLabels[k]}</p>)}
    {!docs&&<strong>Submit a request</strong>}
  </div>;
  return <WizardShell steps={steps} stepIndex={index} error={error} onClose={()=>{if(!busy)close()}} footer={<>
    <ActionButton text="Cancel" enabled={!busy} onClick={close}/>
    {index>0&&<ActionButton text="Back" enabled={!busy} onClick={()=>setIndex(index-1)}/>}
    <ActionButton text={index===5?'Confirm':'Next'} color="black" enabled={!busy&&!!name.trim()&&!!(draft||slug)&&(index<4||validKey)} onClick={()=>index===5?void save():setIndex(index+1)}/>
  </>}>
    <h2>{steps[index].label}</h2>
    {index===0&&<><label>Portal type<select value={type} disabled={!!scope||!!draft} onChange={e=>{setType(e.target.value as PortalType);setSections(defaultSections(e.target.value))}}><option value="DOCUMENTATION">Documentation</option><option value="SERVICE_DESK">Service Management</option></select></label>
      <label>Portal name<input autoFocus value={name} maxLength={100} onChange={e=>setName(e.target.value)}/></label><p>Site identifier · {draft?.slug||slug||'Based on your name'}</p></>}
    {index===1&&(docs?<><label>Reader access<select value={published?'PUBLIC':'RESTRICTED'} onChange={e=>setPublished(e.target.value==='PUBLIC')}><option value="RESTRICTED">Invited readers</option><option value="PUBLIC">Public documentation</option></select></label><p>{published?'Anyone can read explicitly released pages. Internal pages and new edits stay private.':'Only invited readers can view released pages.'}</p></>:<p>Verified customers can send private requests. Use Customers &amp; access to require manager approval. Choose organisations in Products &amp; Services and review staff access before accepting requests.</p>)}
    {index===2&&<><p>{docs?'Publish individual articles from the Wiki after setup.':'After setup use Request types to connect published Forms and choose which actions customers can take.'}</p>
      <HomeModules type={type} sections={sections} onChange={setSections} disabled={busy}/></>}
    {index===3&&<div className="columns"><div><label>Welcome message<textarea maxLength={240} rows={4} value={welcome} onChange={e=>setWelcome(e.target.value)}/></label>
      <PortalAccent {...{accent,colour,setAccent,setColour}} disabled={busy}/>
      </div>{preview}</div>}
    {index===4&&<>
      <label>Portal key<input value={publicKey} maxLength={80} required
        aria-describedby="portal-key-hint" aria-invalid={!validKey} placeholder={docs?'doc':'support'}
        onChange={e=>setKey(e.target.value.toLowerCase())}/></label>
      <p id="portal-key-hint">{validKey?'Previous keys stay reserved for reading links. No custom domain is required.':'Choose a unique key using letters, numbers and single hyphens.'}</p>
      {validKey&&<p className="portal-address">{address}</p>}
      {primary?<p>Custom domain · {primary}</p>:<DomainPicker base={base} value={hostname} onChange={setHostname} disabled={busy}/>}
      {(primary||hostname)&&<p>The portal address redirects to your domain after verification. Until then, the portal stays offline.</p>}
    </>}
    {index===5&&<><dl><dt>Portal address</dt><dd className="portal-address">{address}</dd><dt>Site</dt><dd>{name}</dd><dt>Audience</dt><dd>{audience}</dd><dt>Custom domain</dt><dd>{primary||hostname||'None'}</dd></dl>
      {preview}<p>{current?.desiredEnabled?'Your changes will apply to the active portal.':'Review the site and enable it separately after saving.'}</p></>}
  </WizardShell>
}
