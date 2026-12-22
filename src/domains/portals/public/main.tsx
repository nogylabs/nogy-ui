import { helpPath } from './client';
import {CustomerMenu,type Customer} from './CustomerAccount';
import {Plus} from 'lucide-react';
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
import './desk.css';
import '../../../shared/rich-document/composer/composer.css';
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
import '../../../shared/rich-document/reader/public-reader-blocks.css';

export type Site={supportEnabled?:boolean;canRegister:boolean;name:string;type:'DOCUMENTATION'|'SERVICE_DESK';mode:string;branding:{hasLogo?:boolean;colour?:string;accent?:string;sections?:string[];welcome?:string}};
function Entry(){
  const { root, theme, toggle } = usePortalTheme();
  const [site,setSite]=useState<Site|null>(null),[signed,setSigned]=useState(false),[loading,setLoading]=useState(true);
  const [email,setEmail]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [chart,setChart]=useState('COUNTS');
  const [customer,setCustomer]=useState<Customer|null>(null);
  const [links,setLinks]=useState<{documentationEnabled:boolean;supportEnabled:boolean}>();
  const [token,setToken]=useState(()=>portalRoute==='/sign-in' ? location.hash.slice(1):'');
  async function refresh(){
    let user:Customer|null=null;
    if(spaceKind){
      const [options,current]=await Promise.all([
        centreRequest<{documentationEnabled:boolean;supportEnabled:boolean}>('/info'),
        centreRequest<Customer>('/session').catch(()=>null)
      ]);
      user=current;
      if(!user && await tryStaffExchange().catch(()=>false))user=await centreRequest<Customer>('/session');
      setLinks(options);setCustomer(user);
      if(user){sessionStorage.removeItem('help-signed-out');setCsrf(user.csrf)}
    }
    const info=await publicRequest<Site>('/info');setSite(info);
    applyPortalAccent(info.branding.accent || 'light', info.branding.colour, root.current);
    if(spaceKind==='docs' && info.mode!=='PUBLIC'){
      if(!user) return;
      else {
        try { const session=await publicRequest<{csrf:string}>('/session'); setCsrf(session.csrf); setSigned(true); return; }
        catch { setSite(null); setMessage('This page is unavailable.'); return; }
      }
    }
    try{const s=await publicRequest<{csrf:string;emailNotifications:boolean;chartView:string;hasAvatar:boolean}>('/session');setChart(s.chartView);setCsrf(s.csrf);setSigned(true);}
    catch(e){if(!(e instanceof PublicError && (e.status===401 || e.status===404)))throw e;setCsrf(user?.csrf||'');setSigned(false);}
  }
  useEffect(()=>{if(token)history.replaceState(null,'',location.pathname);void refresh().catch(async e=>{
    if(spaceKind==='support'&&e instanceof PublicError&&e.status===404){if(await centreRequest('/session').catch(()=>false)){setMessage('This desk is unavailable.');return}setSite({canRegister:false,name:'Support',type:'SERVICE_DESK',mode:'CUSTOMER',branding:{}});return;}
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
  const docsHome = spaceKind ? helpPath() : homeUrl;
  const available=Boolean(site) && (signed || (site!.type==='DOCUMENTATION'&&site!.mode==='PUBLIC'));
  return <div ref={root} className="help-portal" data-theme={theme}>
    <PortalHeader
      kind={site?.type==='DOCUMENTATION'?'documentation':'service'}
      title={site?.name || 'Help Centre'}
      home={docsHome}
      logo={site?.branding.hasLogo ? publicApi+'/logo' : null}
      theme={theme}
      toggleTheme={toggle}
      navigation={spaceKind ? customer?<>{links?.documentationEnabled&&<a href={helpPath('/docs')}>Documentation</a>}
        {links?.supportEnabled&&<a href={helpPath('/support')}>Support</a>}
        {spaceKind==='support'&&signed&&<><a href={basePath+'/requests'}>Requests</a><a className="desk-primary" href={basePath}><Plus size={16}/>Request</a></>}
      </>:<><a href={helpPath()}>Help Centre</a>{spaceKind==='docs'&&site?.supportEnabled&&<a href={helpPath('/support')}>Support</a>}</> : undefined}
      actions={customer?<CustomerMenu customer={customer}/>:signed&&!spaceKind?<button className="help-sign-out" onClick={async()=>{await publicRequest('/session','DELETE');setCsrf('');location.replace(homeUrl);}}>Sign out</button>:null}
    />
    {(loading || !site) ? <main><p role="status">{message||'Opening portal…'}</p>{!loading&&spaceKind&&<a href={helpPath()}>Back to Help Centre</a>}</main> :
    <main>{signed && message && <p role="status">{message}</p>}{available && portalRoute!=='/sign-in' ? site.type==='DOCUMENTATION' ? <Reader sections={site.branding.sections} welcome={site.branding.welcome}/> : <Support chart={chart} sections={site.branding.sections} welcome={site.branding.welcome}/> :
    spaceKind?<SupportAuth site={site} centre token=""/>:
    site.type==='SERVICE_DESK' && (!token||token.startsWith('activate.')||token.startsWith('reset-password.'))?
      <SupportAuth site={site} token={token}/>:
    <section className="signin"><h1>Sign in to {site.name}</h1><form onSubmit={e=>{e.preventDefault();void signIn();}}>
      {!token && <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>}
      <button disabled={busy}>{token?'Confirm sign-in':'Send sign-in link'}</button>
    </form><p role="status">{message}</p></section>}</main>}
  </div>;
}
createRoot(document.getElementById('portal')!).render(centreRoute && !spaceKind ? <HelpCentre/> : <Entry/>);
