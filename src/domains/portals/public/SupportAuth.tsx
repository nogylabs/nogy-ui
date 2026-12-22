import { helpPath, helpLocation } from './client';
import {useState, type FormEvent} from 'react';
import {LockKeyhole,Mail,UserRound} from 'lucide-react';
import {AuthField} from '../../identity/components/auth/AuthField';
import PasswordValidator from '../../identity/components/auth/PasswordValidator';
import {centreRequest,homeUrl,portalRoute,publicRequest,setCsrf} from './client';
import type {Site} from './main';

const titles={
  password:'Sign in',register:'Create a customer account','forgot-password':'Recover your password',
  activate:'Confirm your email','reset-password':'Choose a new password',start:'Email me a sign-in link'
};
type Mode=keyof typeof titles;
export default function SupportAuth({site,token,centre=false}:{site:Site;token:string;centre?:boolean}){
  const request = centre ? centreRequest : publicRequest;
  const destination = centre ? (helpLocation.startsWith('/help/docs/') || helpLocation==='/help/account' || /^\/help\/support\/(?!sign-in)/.test(helpLocation) ? location.pathname.replace(/\/$/, '') : helpPath('/support')) : portalRoute;
  const after = centre ? helpPath('/support') : homeUrl;
  const [kind,code,returnState]=token.split('.');
  const [mode,setMode]=useState<Mode>(kind==='activate'||kind==='reset-password'?kind:'password');
  const [email,setEmail]=useState(''),[password,setPassword]=useState('');
  const [message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const newPassword=mode==='register'||mode==='reset-password';
  function change(next:Mode,notice=''){
    setMode(next);setPassword('');setMessage(notice);setError('');
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy)return;
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);setError('');setMessage('');
    try{
      const state=returnState || (await request<{state:string}>('/session/return-state','POST',{email,destination})).state;
      await request('/session/'+mode,'POST',{...fields,state,...(mode==='activate'||mode==='reset-password'?{token:code}:{})});
      if(mode==='password'){
        const s=await request<{csrf:string}>('/session');
        setCsrf(s.csrf);
        const next=state?await request<{path:string}>('/session/return-state/consume','POST',{state}):null;
        location.replace(next?.path||after);
      }else if(mode==='register'){
        change('password','Check your inbox for an activation link. If you already have an account, sign in or recover your password.');
      }else if(mode==='activate'||mode==='reset-password'){
        change('password',mode==='activate'?'Email confirmed. Sign in to continue.':'Password updated. Sign in to continue.');
      }else change('password','If this email is eligible, a link will arrive shortly.');
    }catch(reason){setError((reason as Error).message)}finally{setBusy(false)}
  }
  return <section className="signin support-auth">
    <h1>{titles[mode]}</h1>
    {mode==='register'&&<p>This account gives you customer access to {site.name}.</p>}
    {message&&<p role="status">{message}</p>}
    {error&&<p role="alert">{error}</p>}
    <form onSubmit={submit} key={mode}>
      {mode==='register'&&<AuthField label="Full name" icon={UserRound}><input name="fullName" autoComplete="name" required maxLength={120}/></AuthField>}
      {mode!=='activate'&&mode!=='reset-password'&&<AuthField label="Email" icon={Mail}><input type="email" name="email" value={email}
        onChange={e=>setEmail(e.target.value)} required autoComplete="username" maxLength={254}/></AuthField>}
      {(newPassword||mode==='password')&&<AuthField label="Password" icon={LockKeyhole}><input type="password" name="password"
        autoComplete={newPassword?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} required maxLength={512}/></AuthField>}
      {newPassword&&<><PasswordValidator password={password}/><AuthField label="Confirm password" icon={LockKeyhole}>
        <input type="password" name="confirmPassword" required autoComplete="new-password"/></AuthField></>}
      <button type="submit" disabled={busy}>{busy?'Please wait…':titles[mode]}</button>
    </form>
    <div className="auth-links">{mode==='password'?<>
      {site.canRegister&&<button disabled={busy} onClick={()=>change('register')}>Create a customer account</button>}
      <button disabled={busy} onClick={()=>change('forgot-password')}>Forgot password?</button>
      <button disabled={busy} onClick={()=>change('start')}>Email me a sign-in link</button>
    </>:<button disabled={busy} onClick={()=>change('password')}>Back to sign in</button>}</div>
  </section>;
}
