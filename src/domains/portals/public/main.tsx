import SupportAuth from './SupportAuth';
import Support from './Support';
import { applyPortalAccent } from './portal-accent';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { publicApi, portalRoute, homeUrl, publicRequest, PublicError, setCsrf, centreRoute, spaceKind, basePath } from './client';
import {tryStaffExchange} from './HelpCentre';
import {centreRequest} from './client';
import Reader from './Reader';
import HelpCentre from './HelpCentre';
import PortalHeader from './PortalHeader';
import { usePortalTheme } from './portal-theme';
import './public.css';
import '../../../shared/rich-document/reader/public-reader-blocks.css';

export type Site={supportEnabled?:boolean;canRegister:boolean;name:string;type:'DOCUMENTATION'|'SERVICE_DESK';mode:string;branding:{hasLogo?:boolean;colour?:string;accent?:string;sections?:string[];welcome?:string}};
function Entry(){
  const { root, theme, toggle } = usePortalTheme();
  const [site,setSite]=useState<Site|null>(null),[signed,setSigned]=useState(false),[loading,setLoading]=useState(true);
  const [email,setEmail]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [chart,setChart]=useState('COUNTS'),[hasAvatar,setHasAvatar]=useState(false),[avatarVersion,setAvatarVersion]=useState(0);
  const [notices,setNotices]=useState(false);
  const [token,setToken]=useState(()=>portalRoute==='/sign-in' ? location.hash.slice(1):'');
  async function refresh(){
    const info=await publicRequest<Site>('/info');setSite(info);
    applyPortalAccent(info.branding.accent || 'light', info.branding.colour, root.current);
    if(spaceKind==='docs' && info.mode!=='PUBLIC'){
      const customer=await centreRequest('/session').catch(()=>tryStaffExchange().catch(()=>false));
      if(!customer) return;
      else {
        try { const session=await publicRequest<{csrf:string}>('/session'); setCsrf(session.csrf); setSigned(true); return; }
        catch { setSite(null); setMessage('This page is unavailable.'); return; }
      }
    }
    try{const s=await publicRequest<{csrf:string;emailNotifications:boolean;chartView:string;hasAvatar:boolean}>('/session');setChart(s.chartView);setHasAvatar(s.hasAvatar);setCsrf(s.csrf);setNotices(s.emailNotifications);setSigned(true);}
    catch(e){if(!(e instanceof PublicError && (e.status===401 || e.status===404)))throw e;setCsrf('');setSigned(false);}
  }
  useEffect(()=>{if(token)history.replaceState(null,'',location.pathname);void refresh().catch(e=>{
    if(spaceKind==='support'){setSite({canRegister:false,name:'Support',type:'SERVICE_DESK',mode:'CUSTOMER',branding:{}});return;}
    setMessage(e.message);
  }).finally(()=>setLoading(false));},[]);
  async function signIn(){
    setBusy(true);setMessage('');
    try{
      if(token){
        const [code,state]=token.split('.');
        await publicRequest('/session/exchange','POST',{token:code});setToken('');
        await refresh();
        const next=state?await publicRequest<{path:string}>('/session/return-state/consume','POST',{state}):null;
        location.replace(next?.path||homeUrl);
      }
      else {
        const {state}=await publicRequest<{state:string}>('/session/return-state','POST',{email,destination:portalRoute});
        await publicRequest('/session/start','POST',{email,state});setMessage('If this address is invited, a sign-in link will arrive shortly.');}
    }catch(e){setMessage((e as Error).message);setToken('');}finally{setBusy(false);}
  }
  useEffect(()=>{
    if(!loading&&(!site||site.mode!=='PUBLIC'))document.getElementById('initial-article')?.remove();
  },[loading,site]);
  if(loading&&document.getElementById('initial-article'))return null;
  const docsHome = spaceKind==='docs' ? '/help/docs' : homeUrl;
  const available=Boolean(site) && (signed || (site!.type==='DOCUMENTATION'&&site!.mode==='PUBLIC'));
  return <div ref={root} className="help-portal" data-theme={theme}>
    <PortalHeader
      kind={site?.type==='DOCUMENTATION'?'documentation':'service'}
      title={site?.name || 'Help Centre'}
      home={docsHome}
      logo={site?.branding.hasLogo ? publicApi+'/logo' : null}
      theme={theme}
      toggleTheme={toggle}
      navigation={spaceKind ? <><a href="/help">Help Centre</a>{spaceKind==="docs"&&site?.supportEnabled&&<a href="/help/support">Support</a>}</> : undefined}
      actions={signed?<button className="help-sign-out" onClick={async()=>{await publicRequest('/session','DELETE');setCsrf('');location.replace(spaceKind?'/help':homeUrl);}}>Sign out</button>:null}
    />
    {(loading || !site) ? <main><p role="status">{message||'Opening portal…'}</p></main> :
    <main>{signed && site.type==='SERVICE_DESK' && <details><summary>My profile</summary>
      {hasAvatar && <><img width="64" height="64" alt="My profile" src={publicApi+'/session/avatar?v='+avatarVersion}/>
        <button onClick={async()=>{try{await publicRequest('/session/avatar','DELETE');setHasAvatar(false);}catch(e){setMessage((e as Error).message);}}}>Remove picture</button></>}
      <label>Profile picture (PNG or JPEG, up to 64 KiB)<input type="file" accept="image/png,image/jpeg" onChange={e=>{
        const file=e.target.files?.[0];if(!file)return;if(file.size>65536){setMessage('Choose a picture up to 64 KiB.');return;}
        const reader=new FileReader();reader.onload=async()=>{try{await publicRequest('/session/avatar','PUT',{image:String(reader.result).split(',')[1]});
          setHasAvatar(true);setAvatarVersion(n=>n+1);setMessage('Profile picture saved.');}catch(reason){setMessage((reason as Error).message);}};reader.readAsDataURL(file);
      }}/></label><label>Organisation chart style<select value={chart} onChange={async e=>{
        const chartView=e.target.value;try{await publicRequest('/session/preferences','PATCH',{chartView});setChart(chartView);}catch(reason){setMessage((reason as Error).message);}
      }}><option value="COUNTS">Counts</option><option value="BARS">Bars and counts</option></select></label>
      <label className="email-pref"><input type="checkbox" checked={notices} onChange={async e=>{
      const enabled=e.target.checked;try{await publicRequest('/session/preferences','PATCH',{emailNotifications:enabled});setNotices(enabled);}catch(reason){setMessage((reason as Error).message);}
    }}/>Email me request updates</label></details>}{signed && message && <p role="status">{message}</p>}{available && portalRoute!=='/sign-in' ? site.type==='DOCUMENTATION' ? <Reader sections={site.branding.sections} welcome={site.branding.welcome}/> : <Support chart={chart} sections={site.branding.sections} welcome={site.branding.welcome}/> :
    spaceKind==='docs'?<SupportAuth site={site} centre token=""/>:
    site.type==='SERVICE_DESK' && (!token||token.startsWith('activate.')||token.startsWith('reset-password.'))?
      <SupportAuth site={site} token={token}/>:
    <section className="signin"><h1>Sign in to {site.name}</h1><form onSubmit={e=>{e.preventDefault();void signIn();}}>
      {!token && <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>}
      <button disabled={busy}>{token?'Confirm sign-in':'Send sign-in link'}</button>
    </form><p role="status">{message}</p></section>}</main>}
  </div>;
}
createRoot(document.getElementById('portal')!).render(centreRoute && !spaceKind ? <HelpCentre/> : <Entry/>);
