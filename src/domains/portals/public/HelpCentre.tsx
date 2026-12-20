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
  welcome: string;
  documentationEnabled: boolean;
  supportEnabled: boolean;
  hasLogo: boolean;
  inheritedLogo: boolean;
  canRegister?: boolean;
  accent?: string;
  colour?: string;
};
type Space = { slug: string; name: string; articleCount?: number };
type Hit = { space: string; spaceName: string; slug: string; title: string };

async function tryStaffExchange() {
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
  const rawPath = location.pathname.replace(/\/$/, '') || '/help';
  const path = rawPath === '/help/support/sign-in/sign-in' ? '/help/support/sign-in' : rawPath;
  const [centre, setCentre] = useState<Centre | null>(null);
  const [spaces, setSpaces] = useState<Space[] | null>(null);
  const [hits, setHits] = useState<Hit[]>([]);
  const [query, setQuery] = useState('');
  const [signed, setSigned] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const hash = path === '/help/support/sign-in' ? location.hash.slice(1) : '';
  const accountAction = hash.startsWith('activate.') || hash.startsWith('reset-password.');
  const token = accountAction ? '' : hash;

  useEffect(() => {
    if (rawPath === '/help/support/sign-in/sign-in') {
      history.replaceState(null, '', '/help/support/sign-in' + location.search + location.hash);
    }
  }, [rawPath]);

  useEffect(() => {
    const boot = async () => {
      const info = await centreRequest<Centre>('/info');
      setCentre(info);
      applyPortalAccent(info.accent, info.colour, root.current);
      if (path === '/help/docs') {
        if (!info.documentationEnabled) throw new PublicError(404, 'This page is unavailable.');
        const listed = await centreRequest<{ spaces: Space[] }>('/docs');
        setSpaces(listed.spaces);
      }
      if (path === '/help/support' || path === '/help/support/sign-in') {
        if (!info.supportEnabled) throw new PublicError(404, 'This page is unavailable.');
        try {
          const session = await centreRequest<{ csrf: string }>('/session');
          setCsrf(session.csrf);
          setSigned(true);
        } catch (error) {
          if (!(error instanceof PublicError && error.status === 401)) throw error;
          if (await tryStaffExchange()) {
            const session = await centreRequest<{ csrf: string }>('/session');
            setCsrf(session.csrf);
            setSigned(true);
          }
        }
        if (path === '/help/support') {
          try {
            const desks = await centreRequest<{ desks: Space[] }>('/support');
            setSpaces(desks.desks);
            setSigned(true);
          } catch (error) {
            if (error instanceof PublicError && (error.status === 401 || error.status === 404)) setSpaces(null);
            else throw error;
          }
        }
      }
    };
    void boot().catch((error) => setMessage(error.message)).finally(() => setLoading(false));
  }, [path]);

  useEffect(() => {
    if (path !== '/help/docs' || !query.trim()) { setHits([]); return; }
    const timer = window.setTimeout(() => {
      void centreRequest<{ articles: Hit[] }>('/docs/search?q=' + encodeURIComponent(query)).then((result) => setHits(result.articles)).catch((error) => setMessage(error.message));
    }, 180);
    return () => clearTimeout(timer);
  }, [path, query]);

  useEffect(() => {
    if (!token || loading) return;
    void centreRequest('/session/exchange', 'POST', { token }).then(async () => {
      history.replaceState(null, '', location.pathname);
      location.replace('/help/support');
    }).catch((error) => setMessage(error.message));
  }, [token, loading]);

  const logo = centre && (centre.hasLogo || centre.inheritedLogo) ? '/help/api/help-centre/logo' : null;
  const site: Site = { canRegister: Boolean(centre?.canRegister), name: (centre?.applicationName || 'Help Centre') + ' Support', type: 'SERVICE_DESK', mode: 'CUSTOMER', branding: {} };
  const title = (centre?.applicationName || 'Help') + ' Help Centre';

  return (
    <div ref={root} className="help-portal" data-theme={theme}>
      <PortalHeader
        kind={path.startsWith('/help/docs') ? 'documentation' : 'service'}
        title={title}
        home="/help"
        logo={logo}
        theme={theme}
        toggleTheme={toggle}
        navigation={centre ? <>
          {centre.documentationEnabled && <a href="/help/docs" aria-current={path.startsWith('/help/docs') ? 'page' : undefined}>Documentation</a>}
          {centre.supportEnabled && <a href={signed ? '/help/support' : '/help/support/sign-in'} aria-current={path.startsWith('/help/support') ? 'page' : undefined}>Support</a>}
        </> : null}
        actions={signed ? <button className="help-sign-out" onClick={async () => { await centreRequest('/session', 'DELETE'); setCsrf(''); location.replace('/help'); }}>Sign out</button> : null}
      />
      <main>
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
                <a href="/help/docs">
                  <span><BookOpen size={19} aria-hidden="true" /><strong>Browse documentation</strong></span>
                  <ArrowRight size={17} aria-hidden="true" />
                </a>
              )}
              {centre.supportEnabled && (
                <a href={signed ? '/help/support' : '/help/support/sign-in'}>
                  <span><LifeBuoy size={19} aria-hidden="true" /><strong>Get support</strong></span>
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
                  <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find an article…" />
                </label>
              </div>
            </section>
            <SpaceDirectory kind="docs" spaces={spaces || []} empty="No documentation has been published yet." articles={hits} />
          </>
        )}
        {!loading && centre && path === '/help/support' && (
          signed && spaces
            ? <SpaceDirectory kind="support" spaces={spaces} empty="No support desks are available for your account yet." />
            : <section className="signin"><h1>Sign in to get support</h1><p>Support desks appear after you sign in.</p><p><a href="/help/support/sign-in">Continue to sign in</a></p></section>
        )}
        {!loading && centre && path === '/help/support/sign-in' && (!token || accountAction) && (
          signed && !accountAction ? <p><a href="/help/support">Continue to support</a></p> : <SupportAuth site={site} token={accountAction ? hash : ''} centre />
        )}
        {message && centre && <p role="status">{message}</p>}
      </main>
    </div>
  );
}
