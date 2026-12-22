import { helpPath } from './client';
import PasswordValidator from '../../identity/components/auth/PasswordValidator';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, LogOut, UserRound, Camera, LockKeyhole } from 'lucide-react';
import { basePath, centreApi, centreRequest, publicRequest, PublicError, setCsrf, spaceKind } from './client';
import SettingsSection from '../../../shared/components/settings/SettingsSection';

export type Customer = {
  email:string; fullName:string; csrf:string; canEditName:boolean; canChangePassword:boolean; hasAvatar:boolean; version?:number;
};

function Picture({customer}:{customer:Customer}) {
  const [failed,setFailed]=useState(false);
  const initials=(customer.fullName.trim()||customer.email).split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
  return <span className="customer-picture" aria-hidden="true">{customer.hasAvatar&&!failed?
    <img alt="" src={centreApi+'/session/avatar?v='+(customer.version||0)} onError={()=>setFailed(true)}/>:initials}</span>;
}

export function CustomerMenu({customer}:{customer:Customer}) {
  const [open,setOpen]=useState(false), [error,setError]=useState('');
  const root=useRef<HTMLDivElement>(null), button=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!open)return;
    const outside=(e:Event)=>{if(!root.current?.contains(e.target as Node))setOpen(false)};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);button.current?.focus()}};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside);document.removeEventListener('keydown',escape)};
  },[open]);
  async function logout(){
    try{
      await centreRequest('/session','DELETE').catch(e=>{if(!(e instanceof PublicError&&e.status===401))throw e});
      setCsrf('');
      sessionStorage.setItem('help-signed-out','1');
      location.replace(helpPath());
    }catch{setError('Could not log out. Try again.')}
  }
  return <div className="customer-menu" ref={root}>
    <button ref={button} aria-label="Account menu" aria-expanded={open} className="avatar-trigger" onClick={()=>setOpen(!open)}>
      <Picture key={customer.version} customer={customer}/>
    </button>
    {open&&<div className="account-options">
      <a href={helpPath('/account')+(spaceKind==='support'?'?desk='+basePath.split('/').pop():'')}><UserRound size={16}/>Account</a>
      <button onClick={logout}><LogOut size={16}/>Log out</button>
      {error&&<p role="alert">{error}</p>}
    </div>}
  </div>
}

type Preferences={chartView:string;emailNotifications:boolean;report:boolean;name:string};
const desk=new URLSearchParams(location.search).get('desk')||'';
const deskPath=/^[a-z0-9-]{1,80}$/.test(desk)&&desk!=='sign-in'?helpPath('/support/')+desk:'';
const deskApi=deskPath+'/api/public/portals';

export default function CustomerAccount({customer,update}:{customer:Customer;update:(user:Customer)=>void}){
  const [newPassword,setNewPassword]=useState('');
  const [name,setName]=useState(customer.fullName);
  const [prefs,setPrefs]=useState<Preferences>();
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const file=useRef<HTMLInputElement>(null);
  const password=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    if(!deskPath)return;
    const controller=new AbortController();
    const get=<T,>(path:string)=>publicRequest<T>(path,'GET',undefined,controller.signal,undefined,deskApi);
    Promise.all([get<Preferences>('/session'),get<{name:string;branding:{sections?:string[]}}>('/info'),get<{organizations:unknown[]}>('/orgs')])
      .then(([p,site,orgs])=>setPrefs({...p,name:site.name,report:!!orgs.organizations.length && (site.branding.sections?.includes('report')??true)}))
      .catch(()=>{if(!controller.signal.aborted)setError('Desk preferences are unavailable.')});
    return ()=>controller.abort();
  },[]);
  async function save(action:()=>Promise<void>,notice:string){
    if(busy)return;
    setBusy(true);setMessage('');setError('');
    try{await action();setMessage(notice)}catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  function photo(image?:File){
    return save(async()=>{
      if(image){
        if(image.size>5*1024*1024||!['image/png','image/jpeg','image/gif','image/webp'].includes(image.type))throw Error('Choose a PNG, JPEG, GIF or WebP up to 5 MB.');
        const data=await new Promise<string>((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(String(reader.result).split(',')[1]);
          reader.onerror=()=>reject(Error('Cannot read this file.'));
          reader.readAsDataURL(image);
        });
        await centreRequest('/session/avatar','PUT',{image:data});
      }else await centreRequest('/session/avatar','DELETE');
      update({...customer,hasAvatar:!!image,version:Date.now()});
    },image?'Picture updated.':'Picture removed.');
  }
  function preference(change:Partial<Preferences>){
    if(prefs)void save(async()=>{
      await publicRequest('/session/preferences','PATCH',change,undefined,undefined,deskApi);
      setPrefs({...prefs,...change});
    },'Preference saved.');
  }
  function changePassword(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    void save(async()=>{
      if(fields.newPassword!==fields.confirmPassword)throw Error('Passwords do not match.');
      await centreRequest('/session/change-password','POST',fields);
      sessionStorage.setItem('help-signed-out','1');
      location.replace(helpPath('/support/sign-in'));
    },'Password updated. Sign in again.');
  }
  return <div className="desk-view customer-account">
    <a className="back-link" href={prefs?deskPath:helpPath()}><ArrowLeft size={16}/>{prefs?.name||'Help Centre'}</a>
    <h1>Account</h1>
    <SettingsSection title="Profile">
      <div className="account-row"><Picture key={customer.version} customer={customer}/><div><strong>Profile picture</strong><small>PNG, JPEG, GIF or WebP. Photos are resized automatically.</small></div>
        <input type="file" ref={file} hidden aria-label="Profile picture" accept="image/png,image/jpeg,image/gif,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void photo(f);e.target.value=''}}/>
        <button disabled={busy} onClick={()=>file.current?.click()}><Camera size={15}/>Change picture</button>
        {customer.hasAvatar&&<button disabled={busy} onClick={()=>photo()}>Remove</button>}
      </div>
      <form className="account-row" onSubmit={e=>{e.preventDefault();void save(async()=>{
        const next=await centreRequest<{fullName:string}>('/session/profile','PATCH',{fullName:name});
        setName(next.fullName);update({...customer,...next});
      },'Name updated.')}}>
        <label>Full name<input required maxLength={120} value={name} readOnly={!customer.canEditName} autoComplete="name" onChange={e=>setName(e.target.value)}/></label>
        {customer.canEditName&&name!==customer.fullName&&<><button type="button" onClick={()=>setName(customer.fullName)}>Cancel</button><button type="submit" disabled={busy||!name.trim()}>Save</button></>}
      </form>
      <div className="account-row"><strong>Email</strong><span>{customer.email}</span></div>
    </SettingsSection>
    <SettingsSection title="Security">
      <div className="account-row"><LockKeyhole size={17}/><strong>Password</strong>
        {customer.canChangePassword?<button disabled={busy} onClick={()=>{setError('');password.current?.showModal()}}>Change password</button>:<span>Managed by your sign-in provider</span>}
      </div>
    </SettingsSection>
    {prefs&&<SettingsSection title={prefs.name}>
      <label className="account-row"><input type="checkbox" disabled={busy} checked={prefs.emailNotifications} onChange={e=>preference({emailNotifications:e.target.checked})}/>Email me request updates</label>
      {prefs.report&&<label className="account-row">Organisation chart style<select value={prefs.chartView} disabled={busy} onChange={e=>preference({chartView:e.target.value})}><option value="COUNTS">Counts</option><option value="BARS">Bars and counts</option></select></label>}
    </SettingsSection>}
    <p role="status">{message}</p>{error&&!password.current?.open&&<p role="alert">{error}</p>}
    <dialog ref={password} aria-labelledby="change-title" onClose={()=>{password.current?.querySelector('form')?.reset();setNewPassword('');setError('')}}>
      <form onSubmit={changePassword}><h2 id="change-title">Change password</h2>
        <label>Current password<input type="password" autoComplete="current-password" name="currentPassword" required/></label>
        <label>New password<input type="password" autoComplete="new-password" name="newPassword" onChange={e=>setNewPassword(e.target.value)} minLength={8} required/></label>
        <PasswordValidator password={newPassword}/>
        <small>Sign in again after saving.</small>
        <label>Confirm password<input type="password" autoComplete="new-password" name="confirmPassword" required/></label>
        {error&&<p role="alert">{error}</p>}
        <div className="desk-actions"><button type="button" onClick={()=>password.current?.close()}>Cancel</button><button type="submit" disabled={busy}>Save password</button></div>
      </form>
    </dialog>
  </div>
}
