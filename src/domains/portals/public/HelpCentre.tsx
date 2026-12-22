import { helpPath, hostedHelp, helpLocation } from './client';
import CustomerAccount, { CustomerMenu, type Customer } from './CustomerAccount';
import { ArrowRight, BookOpen, LifeBuoy, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import SupportAuth from './SupportAuth';
import SpaceDirectory from './SpaceDirectory';
import PortalHeader from './PortalHeader';
import { usePortalTheme } from './portal-theme';
import { applyPortalAccent } from './portal-accent';
import { centreRequest, PublicError, setCsrf } from './client';
import type { Site } from './main';
import './public.css';

type Centre = {
  applicationName: string;
  welcome: string; documentationDescription:string; supportDescription:string;
  documentationEnabled: boolean;
  supportEnabled: boolean;
  hasLogo: boolean;
  inheritedLogo: boolean;
  canRegister?: boolean;
  accent?: string;
  colour?: string;
};
type Space = { slug: string; name: string; articleCount?: number; description?:string; requestTypeCount?:number };
type Hit = { space: string; spaceName: string; slug: string; title: string };

export async function tryStaffExchange() {
  if (hostedHelp) return false;
  if(sessionStorage.getItem('help-signed-out')) return false;
  const token = localStorage.getItem('token');
  if (!token) return false;
  const created = await fetch('/api/help-centre/customer-session', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    credentials: 'same-origin',
  });
  if (!created.ok) return false;
  const { code } = await created.json();
  if (typeof code !== 'string') return false;
  await centreRequest('/session/staff-exchange', 'POST', { code });
  return true;
}

export default function HelpCentre() {
  const { root, theme, toggle } = usePortalTheme();
  const rawPath = helpLocation.replace(/\/$/, '') || '/help';
  const path = rawPath === '/help/support/sign-in/sign-in' ? '/help/support/sign-in' : rawPath;
  const [centre, setCentre] = useState<Centre | null>(null);
  const [spaces, setSpaces] = useState<Space[] | null>(null);
  const [next,setNext]=useState<string|null>(null);
  const [searching,setSearching]=useState(false);
  const [hits, setHits] = useState<Hit[]>([]);
  const [query, setQuery] = useState('');
  const [customer,setCustomer]=useState<Customer|null>(null);
  const signed=!!customer;
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const hash = path === '/help/support/sign-in' ? location.hash.slice(1) : '';
  const accountAction = hash.startsWith('activate.') || hash.startsWith('reset-password.');
  const [token,returnState] = accountAction ? ['',''] : hash.split('.');

  useEffect(() => {
    if (rawPath === '/help/support/sign-in/sign-in') {
      history.replaceState(null, '', helpPath('/support/sign-in') + location.search + location.hash);
    }
  }, [rawPath]);

  useEffect(() => {
    const boot = async () => {
      const info = await centreRequest<Centre>('/info');
      setCentre(info);
      applyPortalAccent(info.accent, info.colour, root.current);
      let session = await centreRequest<Customer>('/session').catch(()=>null);
      if (!session && path!=='/help' && await tryStaffExchange().catch(()=>false)) session=await centreRequest<Customer>('/session');
      if(session){setCustomer(session);setCsrf(session.csrf);sessionStorage.removeItem('help-signed-out')}
      if (path === '/help/docs') {
        if (!info.documentationEnabled) throw new PublicError(404, 'This page is unavailable.');
        setSpaces((await centreRequest<{ spaces: Space[] }>('/docs')).spaces);
      }
      if (path === '/help/support' || path === '/help/support/sign-in') {
        if (!info.supportEnabled && !(info.documentationEnabled && path === '/help/support/sign-in')) throw new PublicError(404, 'This page is unavailable.');
        if (path === '/help/support') {
          try {
            const desks = await centreRequest<{ desks: Space[] }>('/support');
            setSpaces(desks.desks);

          } catch (error) {
            if (error instanceof PublicError && (error.status === 401 || error.status === 404)) setSpaces(null);
            else throw error;
          }
        }
      }
    };
    void boot().catch((error) => setMessage(error.message)).finally(() => setLoading(false));
  }, [path]);

  useEffect(()=>{
    if(signed&&path==='/help/support/sign-in'&&!hash&&!location.search&&centre?.supportEnabled)location.replace(helpPath('/support'));
  },[signed,path,hash,centre?.supportEnabled]);
  const [cursor,setCursor]=useState('');
  useEffect(() => {
    if(path!=='/help/docs'||!query.trim()){setHits([]);setNext(null);setSearching(false);return;}
    const controller=new AbortController();
    setSearching(true);
    const timer=window.setTimeout(async()=>{
      try{
        const result=await centreRequest<{articles:Hit[];next:string|null}>('/docs/search?q='+encodeURIComponent(query)+(cursor?'&cursor='+encodeURIComponent(cursor):''),'GET',undefined,controller.signal);
        if(controller.signal.aborted)return;
        setHits(previous=>cursor?[...previous,...result.articles]:result.articles);
        setNext(result.next);
      }catch(error){
        if(!controller.signal.aborted){setMessage((error as Error).message);setHits([]);setNext(null)}
      }finally{if(!controller.signal.aborted)setSearching(false)}
    },180);
    return ()=>{controller.abort();window.clearTimeout(timer)};
  },[path,query,cursor]);
  useEffect(()=>{
    if(path!=='/help/docs')return;
    const resume=()=>{if(!document.hidden){setHits([]);setCursor('');setQuery('');setSpaces([]);void centreRequest<{spaces:Space[]}>('/docs').then(r=>setSpaces(r.spaces)).catch(()=>setSpaces([]))}};
    document.addEventListener('visibilitychange',resume);
    return ()=>document.removeEventListener('visibilitychange',resume);
  },[path]);

  useEffect(() => {
    if (!token || loading) return;
    void centreRequest('/session/exchange', 'POST', { token }).then(async () => {
      history.replaceState(null, '', location.pathname);
      if(returnState){
        const session=await centreRequest<{csrf:string}>('/session');
        setCsrf(session.csrf);
        const next=await centreRequest<{path:string}>('/session/return-state/consume','POST',{state:returnState});
        location.replace(next.path);
      }else location.replace(helpPath('/support'));
    }).catch((error) => setMessage(error.message));
  }, [token, loading]);

  const logo = centre && (centre.hasLogo || centre.inheritedLogo) ? helpPath('/api/help-centre/logo') : null;
  const site: Site = { canRegister: Boolean(centre?.canRegister), name: (centre?.applicationName || 'Help Centre') + ' Support', type: 'SERVICE_DESK', mode: 'CUSTOMER', branding: {} };
  const title = (centre?.applicationName || 'Help') + ' Help Centre';

  return (
    <div ref={root} className="help-portal" data-theme={theme}>
      <PortalHeader
        kind={path.startsWith('/help/docs') ? 'documentation' : 'service'}
        title={title}
        home={helpPath()}
        logo={logo}
        theme={theme}
        toggleTheme={toggle}
        navigation={centre ? <>
          {centre.documentationEnabled && <a href={helpPath('/docs')} aria-current={path.startsWith('/help/docs') ? 'page' : undefined}>Documentation</a>}
          {centre.supportEnabled && <a href={signed ? helpPath('/support') : helpPath('/support/sign-in')} aria-current={path.startsWith('/help/support') ? 'page' : undefined}>Support</a>}
        </> : null}
        actions={customer?<CustomerMenu customer={customer}/>:null}
      />
      <main>
        {!loading && centre && path==='/help/account' && (customer?<CustomerAccount customer={customer} update={setCustomer}/>:<SupportAuth site={site} centre token=""/>)}
        {loading && <p role="status">Opening Help Centre…</p>}
        {!loading && !centre && <p role="alert">{message || 'This page is unavailable.'}</p>}
        {!loading && centre && path === '/help' && (
          <>
            <section className="community-portal-preview__hero">
              <div>
                <span className="community-portal-preview__eyebrow">Help Centre</span>
                <h1>{centre.welcome || 'How can we help?'}</h1>
                <p>Find an answer, browse documentation, or get support.</p>
              </div>
            </section>
            <nav className="community-portal-preview__quick-actions" aria-label="Help Centre actions">
              {centre.documentationEnabled && (
                <a href={helpPath('/docs')}>
                  <span><BookOpen size={19} aria-hidden="true" /><span className="help-card-copy"><strong>Browse documentation</strong><small>{centre.documentationDescription}</small></span></span>
                  <ArrowRight size={17} aria-hidden="true" />
                </a>
              )}
              {centre.supportEnabled && (
                <a href={signed ? helpPath('/support') : helpPath('/support/sign-in')}>
                  <span><LifeBuoy size={19} aria-hidden="true" /><span className="help-card-copy"><strong>Get support</strong><small>{centre.supportDescription}</small></span></span>
                  <ArrowRight size={17} aria-hidden="true" />
                </a>
              )}
            </nav>
          </>
        )}
        {!loading && centre && path === '/help/docs' && (
          <>
            <section className="community-portal-preview__hero">
              <div>
                <span className="community-portal-preview__eyebrow">Documentation</span>
                <h1>{centre.welcome || 'How can we help?'}</h1>
                <label className="community-portal-preview__search">
                  <Search size={20} aria-hidden="true" />
                  <input type="search" value={query} aria-label="Search all documentation" onChange={(event) => {setQuery(event.target.value);setCursor("");setHits([]);setNext(null)}} placeholder="Find an article…" />
                </label>
              </div>
            </section>
            {query.trim() && !searching && !hits.length && <p role="status">No matching articles.</p>}
            <SpaceDirectory kind="docs" more={next && <button type="button" disabled={searching} onClick={()=>setCursor(next)}>More results</button>} spaces={spaces || []} empty="No documentation has been published yet." articles={hits} />
          </>
        )}
        {!loading && centre && path === '/help/support' && (
          signed && spaces
            ? <SpaceDirectory kind="support" spaces={spaces} empty="No support desks are available for your account yet." />
            : <section className="signin"><h1>Sign in to get support</h1><p>Support desks appear after you sign in.</p><p><a href={helpPath('/support/sign-in')}>Continue to sign in</a></p></section>
        )}
        {!loading && centre && path === '/help/support/sign-in' && (!token || accountAction) && (
          signed && !accountAction && !location.search && centre.supportEnabled ? <p role="status">Opening support…</p> : <SupportAuth site={site} token={accountAction ? hash : ''} centre />
        )}
        {message && centre && <p role="status">{message}</p>}
      </main>
    </div>
  );
}
