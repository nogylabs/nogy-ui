import {useState,useEffect} from 'react';
import {getRuntimeApiBase} from '../../../shared/lib/runtime-api-base';
import {CatalogueSheet,thStyle,tdStyle,tableCardStyle} from './CatalogueSheet';
import {Building2} from 'lucide-react';
import {Link} from 'react-router-dom';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import ActionButton from '../../../shared/components/ActionButton';
type Org={id:string;name:string;disabledAt:string|null;members:{contact:{email:string;verifiedAt:string|null;linkedUserId:string|null}}[]};
export default function OrganisationDirectory({creating,cancel}:{creating:boolean;cancel:()=>void}){
 const [selected,setSelected]=useState('');
 const [tab,setTab]=useState('customers');
 const close=()=>setSelected('');

 const [orgs,setOrgs]=useState<Org[]>([]),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[search,setSearch]=useState('');
 async function run(input?:Record<string,string>){
   setBusy(true);setMessage('');
   const url=getRuntimeApiBase()+'/api/catalogue/organisations';
   const headers={'Authorization':'Bearer '+localStorage.getItem('token'),'Content-Type':'application/json'};
   try{
     if(input){
       const r=await fetch(url,{headers,method:'POST',body:JSON.stringify(input)});
       if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Unable to save changes.');
     }
     const response=await fetch(url,{headers,cache:'no-store'});
     if(!response.ok)throw Error('Unable to load organisations.');
     setOrgs(await response.json()); if(input?.action==='create')cancel();
   }catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
 }
 useEffect(()=>{void run()},[]);
 const inputStyle={padding:'8px 12px',maxWidth:'100%',background:'var(--ng-surface-panel)',border:'1px solid var(--ng-border)',borderRadius:8,color:'inherit'};
 const row={display:'flex',alignItems:'center',gap:10,flexWrap:'wrap' as const,marginBlock:12};
 const o=orgs.find(org=>org.id===selected);
 const filtered=orgs.filter(o=>[o.name,...o.members.map(m=>m.contact.email)].some(v=>v.toLowerCase().includes(search.trim().toLowerCase())));
 return <>
  <div style={{...row,justifyContent:'space-between'}}><input type="search" style={inputStyle} aria-label="Find organisation" placeholder="Search organisations" value={search} onChange={e=>setSearch(e.target.value)}/>
   {creating&&<form style={row} onSubmit={e=>{e.preventDefault();const form=e.currentTarget;void run({action:'create',name:String(new FormData(form).get('name'))})}}>
    <input autoFocus required aria-label="Organisation name" name="name" placeholder="Organisation name" style={inputStyle} maxLength={120}/>
    <ActionButton text="Create organisation" enabled={!busy} type="submit" color="black"/>
   <ActionButton text="Cancel" onClick={cancel}/></form>}</div>
   {message&&<p role="alert">{message}</p>}
   <div style={tableCardStyle}><table style={{width:'100%',borderCollapse:'collapse'}}>
    <thead><tr>{['Name','Customers','Status'].map(t=><th style={thStyle} key={t}>{t}</th>)}</tr></thead>
    <tbody>{filtered.map(org=><tr style={{borderBottom:'1px solid var(--ng-border,#e2e8f0)',cursor:'pointer'}}
      key={org.id} onClick={()=>{setTab('customers');setSelected(org.id)}}>
      <td style={tdStyle}><button style={{display:'flex',alignItems:'center',gap:10,border:0,background:'none',fontWeight:600,cursor:'pointer',color:'inherit',fontSize:14}}><Building2 size={18}/>{org.name}</button></td>
      <td style={tdStyle}>{org.members.length}</td><td style={tdStyle}>{org.disabledAt?'Disabled':'Active'}</td>
    </tr>)}</tbody>
   </table></div>
   {!filtered.length&&<p>{busy?'Loading organisations…':'No matching organisations.'}</p>}
   {o&&<CatalogueSheet close={close}>
     <div style={{...row,justifyContent:'space-between'}}><h2 style={{fontSize:20,margin:0}}>{o.name}</h2><ActionButton text="Close" onClick={close}/></div>
     <SegmentedTabs aria-label="Organisation details" value={tab} onChange={setTab}
       items={[{value:'customers',label:'Customers',count:o.members.length},{value:'activities',label:'Activities'},{value:'settings',label:'Details'}]}/>
     {message&&<p role="alert">{message}</p>}
     {tab==='activities'?<RelatedActivities key={o.id} id={o.id}/>:tab==='settings'?<>
     <form style={row} onSubmit={e=>{e.preventDefault();void run({action:'rename',id:o.id,name:String(new FormData(e.currentTarget).get('name'))})}}>
       <input name="name" style={inputStyle} aria-label="Display name" defaultValue={o.name} required/><ActionButton text="Rename" type="submit" enabled={!busy}/>
       <ActionButton text={o.disabledAt?'Restore':'Disable'} enabled={!busy} onClick={()=>{if(o.disabledAt||confirm('Disable access across all service desks for this organisation?'))void run({id:o.id,action:o.disabledAt?'restore':'disable'})}}/>
     </form>
     <div style={row}><label>Organisation logo for support portals<input type="file" accept="image/png,image/jpeg" disabled={busy} onChange={e=>{
       const image=e.target.files?.[0];if(!image)return;
       if(image.size>65536){setMessage('Select an image up to 64 KB.');return}
       const reader=new FileReader();
       reader.onload=()=>void run({action:'logo',id:o.id,logo:String(reader.result).split(',')[1]});
       reader.readAsDataURL(image);
     }}/></label><ActionButton text="Remove logo" enabled={!busy} onClick={()=>{if(confirm('Remove this logo from support portals?'))void run({action:'logo',id:o.id,logo:''})}}/></div>
     </>:<>
     <p>Membership controls shared requests. Portal access is managed separately.</p>
     {o.members.map(({contact})=><div style={row} key={contact.email}><strong>{contact.email}</strong>{contact.linkedUserId?'Linked account':'Contact'} · {contact.verifiedAt?'Verified':'Pending verification'}<ActionButton text="Remove" enabled={!busy} onClick={()=>{if(confirm('Remove this membership from every service desk?'))void run({action:'remove',id:o.id,email:contact.email})}}/></div>)}
     <form style={row} onSubmit={e=>{e.preventDefault();const form=e.currentTarget;void run({id:o.id,action:'add',email:String(new FormData(form).get('email'))});form.reset()}}>
       <input name="email" type="email" style={inputStyle} placeholder="customer@example.com" aria-label="Customer email" required/>
       <ActionButton type="submit" text="Add customer" enabled={!busy&&!o.disabledAt}/>
     </form>
     </>}
   </CatalogueSheet>}
 </>
}
function RelatedActivities({id}:{id:string}){
 const [page,setPage]=useState(0);
 const [data,setData]=useState<{total:number;items:{key:string;summary:string;workspaceId:string;currentStatus:{name:string}}[]}>();
 const [error,setError]=useState('');
 useEffect(()=>{
  const c=new AbortController();
  setData(undefined);setError('');
  fetch(getRuntimeApiBase()+'/api/catalogue/organisations/'+id+'/activities?page='+page,
    {headers:{Authorization:'Bearer '+localStorage.getItem('token')},signal:c.signal,cache:'no-store'})
   .then(r=>{if(!r.ok)throw Error();return r.json()})
   .then(data=>{if(!c.signal.aborted)setData(data)})
   .catch(()=>{if(!c.signal.aborted)setError('Unable to load activities.')});
  return ()=>c.abort();
 },[id,page]);
 if(!data)return <p>{error||'Loading activities…'}</p>;
 return <><p>{data.total} visible activities</p>
  {data.items.map(a=><p key={a.key}>
    <Link to={'/workspaces/'+a.workspaceId+'/activities/'+a.key}>{a.key} · {a.summary}</Link> · {a.currentStatus.name}
  </p>)}
  {page>0&&<ActionButton text="Previous" onClick={()=>setPage(page-1)}/>}
  {(page+1)*20<data.total&&<ActionButton text="Next" onClick={()=>setPage(page+1)}/>}
 </>
}
